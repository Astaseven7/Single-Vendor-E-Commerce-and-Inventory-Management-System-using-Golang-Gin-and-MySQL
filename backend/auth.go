package main

import (
	"crypto/rand"
	"database/sql"
	"encoding/hex"
	"errors"
	"net/http"
	"os"
	"strings"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
	"golang.org/x/crypto/bcrypt"
)

type User struct {
	ID          int    `json:"id_user"`
	IDPelanggan *int64 `json:"id_pelanggan"`
	Username    string `json:"username"`
	Role        string `json:"role"`
	IsActive    bool   `json:"is_active"`
}

type LoginRequest struct {
	Username string `json:"username" binding:"required"`
	Password string `json:"password" binding:"required"`
}

type Session struct {
	UserID    int
	ExpiresAt time.Time
}

var sessions = make(map[string]Session)
var sessionMu sync.Mutex
var nextCleanup time.Time

func sessionCookieName() string {
	if os.Getenv("MONO_DOCKER") == "1" {
		return "mono_docker_session"
	}
	return "session_token"
}

func secureCookie(c *gin.Context) bool {
	return c.Request.TLS != nil || os.Getenv("COOKIE_SECURE") == "true" || gin.Mode() == gin.ReleaseMode
}

// Older registrations stored the email as username. Accept a matching
// local part only when it also matches the name and identifies one account.
const legacyAliasSQL = "u.role='pelanggan' AND u.username=p.email AND p.nama=? AND p.nama=SUBSTRING_INDEX(p.email,'@',1) AND p.email LIKE '%@%'"

const loginSQL = "SELECT u.id_user,u.id_pelanggan,u.username,u.password_hash,u.role,u.is_active FROM users u LEFT JOIN pelanggan p USING(id_pelanggan) WHERE u.username=? OR (u.role='pelanggan' AND p.email=? AND p.email LIKE '%@%') OR (" + legacyAliasSQL + ") ORDER BY u.username=? DESC LIMIT 2"

func login(db *sql.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req LoginRequest
		var user User
		var passwordHash string

		if c.ContentType() != "application/json" {
			c.JSON(415, gin.H{"message": "Gunakan JSON"})
			return
		}

		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(400, gin.H{
				"message": "Username dan password wajib diisi",
			})
			return
		}

		if len(req.Password) > 72 {
			c.JSON(401, gin.H{
				"message": "Username atau password salah",
			})
			return
		}

		rows, err := db.QueryContext(c.Request.Context(), loginSQL, req.Username, req.Username, req.Username, req.Username)
		if err != nil {
			c.JSON(500, gin.H{"message": "Database error"})
			return
		}
		defer rows.Close()
		if !rows.Next() {
			err = rows.Err()
			if err == nil {
				err = sql.ErrNoRows
			}
		} else {
			err = rows.Scan(
				&user.ID,
				&user.IDPelanggan,
				&user.Username,
				&passwordHash,
				&user.Role,
				&user.IsActive,
			)

			if err == nil && rows.Next() && !strings.EqualFold(user.Username, req.Username) {
				err = sql.ErrNoRows
			}
			if err == nil {
				err = rows.Err()
			}
		}
		rows.Close()
		if err == sql.ErrNoRows {
			c.JSON(401, gin.H{
				"message": "Username atau password salah",
			})
			return
		}

		if err != nil {
			c.JSON(500, gin.H{
				"message": "Database error",
			})
			return
		}

		if !user.IsActive || bcrypt.CompareHashAndPassword(
			[]byte(passwordHash),
			[]byte(req.Password),
		) != nil {
			c.JSON(401, gin.H{
				"message": "Username atau password salah",
			})
			return
		}

		tokenBytes := make([]byte, 32)

		if _, err := rand.Read(tokenBytes); err != nil {
			c.JSON(500, gin.H{
				"message": "Gagal membuat session",
			})
			return
		}

		if _, err = db.ExecContext(c.Request.Context(), "INSERT INTO audit_log(id_user,aktivitas,nama_tabel,id_record) VALUES(?,'LOGIN','users',?)", user.ID, user.ID); err != nil {
			staffError(c)
			return
		}
		token := hex.EncodeToString(tokenBytes)
		oldToken, _ := c.Cookie(sessionCookieName())

		sessionMu.Lock()

		now := time.Now()
		if !now.Before(nextCleanup) {
			nextCleanup = now.Add(time.Minute)
			for key, session := range sessions {
				if now.After(session.ExpiresAt) {
					delete(sessions, key)
				}
			}

		}
		delete(sessions, oldToken)

		sessions[token] = Session{
			UserID:    user.ID,
			ExpiresAt: time.Now().Add(time.Hour),
		}

		sessionMu.Unlock()

		c.SetSameSite(http.SameSiteStrictMode)
		c.SetCookie(
			sessionCookieName(), token,
			3600, "/", "", secureCookie(c), true,
		)

		c.JSON(200, gin.H{
			"status":  "success",
			"message": "Login berhasil",
			"user":    user,
		})
	}
}

func logout(c *gin.Context) {
	token, _ := c.Cookie(sessionCookieName())

	sessionMu.Lock()
	if s, ok := sessions[token]; ok {
		c.Set("logoutUser", s.UserID)
	}
	delete(sessions, token)
	sessionMu.Unlock()

	c.SetSameSite(http.SameSiteStrictMode)
	c.SetCookie(
		sessionCookieName(), "",
		-1, "/", "", secureCookie(c), true,
	)

	c.JSON(200, gin.H{
		"message": "Logout berhasil",
	})
}

func requireAuth(db *sql.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		token, err := c.Cookie(sessionCookieName())

		if err != nil {
			c.AbortWithStatusJSON(401, gin.H{
				"message": "Silakan login terlebih dahulu",
			})
			return
		}

		sessionMu.Lock()
		session, exists := sessions[token]

		valid := exists &&
			time.Now().Before(session.ExpiresAt)

		if !valid {
			delete(sessions, token)
		}

		sessionMu.Unlock()

		if !valid {
			c.AbortWithStatusJSON(401, gin.H{
				"message": "Session tidak valid",
			})
			return
		}

		var user User

		err = db.QueryRowContext(
			c.Request.Context(),
			`SELECT id_user, id_pelanggan,
			username, role, is_active
			FROM users WHERE id_user = ?`,
			session.UserID,
		).Scan(
			&user.ID,
			&user.IDPelanggan,
			&user.Username,
			&user.Role,
			&user.IsActive,
		)

		if err == sql.ErrNoRows || (err == nil && !user.IsActive) {
			c.AbortWithStatusJSON(401, gin.H{
				"message": "Akun tidak aktif",
			})
			return
		}

		if err != nil {
			c.AbortWithStatusJSON(500, gin.H{
				"message": "Database error",
			})
			return
		}

		c.Set("user", user)
		c.Next()
	}
}

func requireRole(roles ...string) gin.HandlerFunc {
	return func(c *gin.Context) {
		user := c.MustGet("user").(User)

		for _, role := range roles {
			if user.Role == role {
				c.Next()
				return
			}
		}

		c.AbortWithStatusJSON(403, gin.H{
			"message": "Anda tidak memiliki hak akses",
		})
	}
}

func registerAuthRoutes(router *gin.Engine, db *sql.DB) {
	router.POST("/api/register", registerCustomer(db))
	router.POST("/api/login", login(db))
	router.POST("/api/logout", func(c *gin.Context) {
		logout(c)
		if id, ok := c.Get("logoutUser"); ok && db != nil {
			// Logout remains effective even when audit storage is unavailable.
			if _, err := db.ExecContext(c.Request.Context(), "INSERT INTO audit_log(id_user,aktivitas,nama_tabel,id_record) VALUES(?,'LOGOUT','users',?)", id, id); err != nil {
				_ = c.Error(errors.New("logout audit unavailable"))
			}
		}
	})

	router.GET("/api/me", requireAuth(db),
		func(c *gin.Context) {
			c.JSON(200, c.MustGet("user"))
		},
	)

	router.GET("/api/pelanggan/check",
		requireAuth(db),
		requireRole("pelanggan"),
		func(c *gin.Context) {
			c.JSON(200, gin.H{
				"message": "Akses pelanggan berhasil",
			})
		},
	)

	router.GET("/api/admin/check",
		requireAuth(db),
		requireRole("admin", "super_admin"),
		func(c *gin.Context) {
			c.JSON(200, gin.H{
				"message": "Akses admin berhasil",
			})
		},
	)

	router.GET("/api/super-admin/check",
		requireAuth(db),
		requireRole("super_admin"),
		func(c *gin.Context) {
			c.JSON(200, gin.H{
				"message": "Akses super admin berhasil",
			})
		},
	)
}
