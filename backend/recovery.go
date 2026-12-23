package main

import (
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"crypto/tls"
	"database/sql"
	"encoding/hex"
	"fmt"
	"math/big"
	"net"
	"net/mail"
	"net/smtp"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"
	"unicode/utf8"

	"github.com/gin-gonic/gin"
	"github.com/joho/godotenv"
	"golang.org/x/crypto/bcrypt"
)

type challenge struct {
	id       int
	role     string
	hash     string
	code     [32]byte
	expires  time.Time
	attempts int
	verified bool
}
type recovery struct {
	mu                    sync.Mutex
	pending               map[string]challenge
	next                  map[string]time.Time
	send                  func(string, string) error
	superName, superEmail string
}

func recoveryConfig() *recovery {
	home, _ := os.UserHomeDir()
	cfg, _ := godotenv.Read(filepath.Join(home, ".mono-recovery.env"))
	get := func(k string) string {
		if s := os.Getenv(k); s != "" {
			return s
		}
		return cfg[k]
	}
	r := &recovery{pending: make(map[string]challenge), next: make(map[string]time.Time), superName: get("MONO_SUPER_USERNAME"), superEmail: get("MONO_SUPER_EMAIL")}
	user, pass := get("MONO_GMAIL"), get("MONO_GMAIL_APP_PASSWORD")
	if user != "" && pass != "" {
		r.send = func(to, code string) error {
			const host = "smtp.gmail.com"
			conn, err := tls.DialWithDialer(&net.Dialer{Timeout: 10 * time.Second}, "tcp", host+":465", &tls.Config{ServerName: host, MinVersion: tls.VersionTLS12})
			if err != nil {
				return err
			}
			defer conn.Close()
			conn.SetDeadline(time.Now().Add(15 * time.Second))
			client, err := smtp.NewClient(conn, host)
			if err != nil {
				return err
			}
			defer client.Close()
			if err = client.Auth(smtp.PlainAuth("", user, pass, host)); err != nil {
				return err
			}
			if err = client.Mail(user); err != nil {
				return err
			}
			if err = client.Rcpt(to); err != nil {
				return err
			}
			w, err := client.Data()
			if err != nil {
				return err
			}
			if _, err = fmt.Fprintf(w, "From: MONO <%s>\r\nTo: %s\r\nSubject: MONO password reset\r\n\r\nYour code is %s. It expires in 5 minutes. Never share this code. Ignore this message if you did not request it.\r\n", user, to, code); err != nil {
				return err
			}
			return w.Close()
		}
	}
	return r
}

func randomKey() string { var b [32]byte; rand.Read(b[:]); return hex.EncodeToString(b[:]) }
func (r *recovery) issue(key string, ch challenge, to string) {
	n, err := rand.Int(rand.Reader, big.NewInt(1000000))
	if err != nil {
		return
	}
	code := fmt.Sprintf("%06d", n)
	ch.code = sha256.Sum256([]byte(code))
	ch.expires = time.Now().Add(5 * time.Minute)
	r.mu.Lock()
	for k, v := range r.pending {
		if v.id == ch.id {
			delete(r.pending, k)
		}
	}
	r.pending[key] = ch
	r.mu.Unlock()
	if r.send(to, code) != nil {
		r.mu.Lock()
		delete(r.pending, key)
		r.mu.Unlock()
		fmt.Fprintln(os.Stderr, "MONO: recovery email delivery failed. Check SMTP settings.")
	}
}

func (r *recovery) verify(key, code string) string {
	r.mu.Lock()
	defer r.mu.Unlock()
	ch, ok := r.pending[key]
	if !ok || ch.verified || time.Now().After(ch.expires) {
		return ""
	}
	delete(r.pending, key)
	sum := sha256.Sum256([]byte(code))
	if subtle.ConstantTimeCompare(ch.code[:], sum[:]) != 1 {
		ch.attempts++
		if ch.attempts < 5 {
			r.pending[key] = ch
		}
		return ""
	}
	token := randomKey()
	ch.verified = true
	ch.expires = time.Now().Add(5 * time.Minute)
	r.pending[token] = ch
	return token
}

func (r *recovery) take(token string) (challenge, bool) {
	r.mu.Lock()
	defer r.mu.Unlock()
	ch, ok := r.pending[token]
	if !ok || !ch.verified || time.Now().After(ch.expires) {
		return challenge{}, false
	}
	delete(r.pending, token)
	return ch, true
}

func (r *recovery) request(db *sql.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		var in struct{ Email, Role string }
		if c.ShouldBindJSON(&in) != nil {
			c.AbortWithStatus(400)
			return
		}
		email := strings.TrimSpace(in.Email)
		a, err := mail.ParseAddress(email)
		if err != nil || a.Address != email || len(email) > 150 || (in.Role != "pelanggan" && in.Role != "super_admin") {
			c.JSON(400, gin.H{"message": "Enter a valid email."})
			return
		}
		if r.send == nil || (in.Role == "super_admin" && (r.superName == "" || r.superEmail == "")) {
			c.JSON(503, gin.H{"message": "Email recovery is not configured. Contact the store owner."})
			return
		}
		now := time.Now()
		r.mu.Lock()
		for k, t := range r.next {
			if now.After(t) {
				delete(r.next, k)
			}
		}
		for k, ch := range r.pending {
			if now.After(ch.expires) {
				delete(r.pending, k)
			}
		}
		key := strings.ToLower(email)
		if now.Before(r.next[key]) || len(r.next) >= 30 {
			r.mu.Unlock()
			c.JSON(429, gin.H{"message": "Wait one minute before requesting another code."})
			return
		}
		r.next[key] = now.Add(time.Minute)
		r.mu.Unlock()
		var ch challenge
		var to string
		ch.role = in.Role
		if in.Role == "pelanggan" {
			err = db.QueryRowContext(c.Request.Context(), `SELECT MIN(u.id_user),MIN(u.password_hash),MIN(p.email) FROM users u JOIN pelanggan p USING(id_pelanggan) WHERE u.role='pelanggan' AND u.is_active=1 AND p.email=? HAVING COUNT(*)=1`, email).Scan(&ch.id, &ch.hash, &to)
		} else {
			to = r.superEmail
			err = db.QueryRowContext(c.Request.Context(), "SELECT id_user,password_hash FROM users WHERE username=? AND role='super_admin' AND is_active=1", r.superName).Scan(&ch.id, &ch.hash)
		}
		if err != nil && err != sql.ErrNoRows {
			c.JSON(503, gin.H{"message": "Recovery unavailable."})
			return
		}
		ticket := randomKey()
		if err == nil && strings.EqualFold(email, to) {
			go r.issue(ticket, ch, to)
		}
		c.JSON(202, gin.H{"ticket": ticket})
	}
}

func updatePassword(c *gin.Context, db *sql.DB, ch challenge, password string) {
	hash, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	if err != nil {
		c.AbortWithStatus(500)
		return
	}
	tx, err := db.BeginTx(c.Request.Context(), nil)
	if err != nil {
		staffError(c)
		return
	}
	defer tx.Rollback()
	result, err := tx.ExecContext(c.Request.Context(), "UPDATE users SET password_hash=? WHERE id_user=? AND role=? AND is_active=1 AND BINARY password_hash=?", string(hash), ch.id, ch.role, ch.hash)
	if err != nil {
		c.JSON(503, gin.H{"message": "Password update unavailable. Contact the store owner."})
		return
	}
	if n, _ := result.RowsAffected(); n != 1 {
		c.JSON(409, gin.H{"message": "Account changed. Start again."})
		return
	}
	actor := ch.id
	if raw, ok := c.Get("user"); ok {
		actor = raw.(User).ID
	}
	_, err = tx.ExecContext(c.Request.Context(), "INSERT INTO audit_log(id_user,aktivitas,nama_tabel,id_record) VALUES(?,'PASSWORD_RESET','users',?)", actor, ch.id)
	if err != nil || tx.Commit() != nil {
		staffError(c)
		return
	}
	sessionMu.Lock()
	for token, s := range sessions {
		if s.UserID == ch.id {
			delete(sessions, token)
		}
	}
	sessionMu.Unlock()
	c.JSON(200, gin.H{"message": "Password updated."})
}

func registerRecovery(router *gin.Engine, db *sql.DB) {
	r := recoveryConfig()
	group := router.Group("/api/recovery", func(c *gin.Context) {
		c.Header("Cache-Control", "no-store")
		if c.ContentType() != "application/json" {
			c.AbortWithStatus(415)
			return
		}
		c.Next()
	})
	group.POST("/request", r.request(db))
	group.POST("/verify", func(c *gin.Context) {
		var in struct{ Ticket, Code string }
		if c.ShouldBindJSON(&in) != nil {
			c.AbortWithStatus(400)
			return
		}
		token := r.verify(in.Ticket, in.Code)
		if token == "" {
			c.JSON(400, gin.H{"message": "Invalid or expired code. Request a new code if needed."})
			return
		}
		c.JSON(200, gin.H{"token": token})
	})
	reset := func(admin bool) gin.HandlerFunc {
		return func(c *gin.Context) {
			var in struct{ Token, Password, Username, Current string }
			if c.ShouldBindJSON(&in) != nil || utf8.RuneCountInString(in.Password) < 8 || len(in.Password) > 72 {
				c.JSON(400, gin.H{"message": "Use at least 8 characters and at most 72 bytes."})
				return
			}
			var ch challenge
			if admin {
				var current string
				actor := c.MustGet("user").(User)
				if db.QueryRow("SELECT password_hash FROM users WHERE id_user=? AND role='super_admin' AND is_active=1", actor.ID).Scan(&current) != nil || bcrypt.CompareHashAndPassword([]byte(current), []byte(in.Current)) != nil {
					c.JSON(403, gin.H{"message": "Confirm your superadmin password."})
					return
				}
				ch.role = "admin"
				if db.QueryRow("SELECT id_user,password_hash FROM users WHERE username=? AND role='admin' AND is_active=1", strings.TrimSpace(in.Username)).Scan(&ch.id, &ch.hash) != nil {
					c.JSON(404, gin.H{"message": "Active admin not found."})
					return
				}
			} else {
				var ok bool
				ch, ok = r.take(in.Token)
				if !ok {
					c.JSON(400, gin.H{"message": "Reset expired. Request a new code."})
					return
				}
			}
			updatePassword(c, db, ch, in.Password)
		}
	}
	group.POST("/reset", reset(false))
	group.POST("/admin", requireAuth(db), requireRole("super_admin"), reset(true))
}
