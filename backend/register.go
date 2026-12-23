package main

import (
	"database/sql"
	"errors"
	"net/mail"
	"regexp"
	"strings"
	"unicode/utf8"

	"github.com/gin-gonic/gin"
	"github.com/go-sql-driver/mysql"
	"golang.org/x/crypto/bcrypt"
)

var validUsername = regexp.MustCompile("^[A-Za-z0-9._]{3,30}$")

func registerCustomer(db *sql.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req struct{ Name, Username, Email, Password string }
		if c.ContentType() != "application/json" || c.ShouldBindJSON(&req) != nil {
			c.JSON(400, gin.H{"message": "Invalid registration data."})
			return
		}
		name, email := strings.TrimSpace(req.Name), strings.TrimSpace(req.Email)
		username := strings.TrimSpace(req.Username)
		if !validUsername.MatchString(username) {
			c.JSON(400, gin.H{"message": "Username must contain 3 to 30 letters, numbers, dots or underscores."})
			return
		}
		address, err := mail.ParseAddress(email)
		if name == "" || utf8.RuneCountInString(name) > 100 || err != nil || address.Address != email || len(email) > 100 {
			c.JSON(400, gin.H{"message": "Enter a valid name and email (maximum 100 characters each)."})
			return
		}
		if utf8.RuneCountInString(req.Password) < 8 || len(req.Password) > 72 {
			c.JSON(400, gin.H{"message": "Password must contain at least 8 characters and at most 72 bytes."})
			return
		}
		fail := func(err error) {
			var mysqlErr *mysql.MySQLError
			if errors.As(err, &mysqlErr) && mysqlErr.Number == 1062 {
				c.JSON(409, gin.H{"message": "Username or email already in use."})
				return
			}
			c.JSON(500, gin.H{"message": "Could not create account."})
		}
		hash, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
		if err != nil {
			fail(err)
			return
		}
		ctx := c.Request.Context()
		tx, err := db.BeginTx(ctx, nil)
		if err != nil {
			fail(err)
			return
		}
		defer tx.Rollback()

		var lastID int64
		err = tx.QueryRowContext(ctx, "SELECT id_pelanggan FROM pelanggan ORDER BY id_pelanggan DESC LIMIT 1 FOR UPDATE").Scan(&lastID)
		if err != nil && err != sql.ErrNoRows {
			fail(err)
			return
		}
		var taken bool
		err = tx.QueryRowContext(ctx, "SELECT EXISTS(SELECT 1 FROM users u LEFT JOIN pelanggan p USING(id_pelanggan) WHERE u.username IN (?,?) OR p.email=? OR ("+legacyAliasSQL+"))", username, email, email, username).Scan(&taken)
		if err != nil {
			fail(err)
			return
		}
		if taken {
			c.JSON(409, gin.H{"message": "Username or email already in use."})
			return
		}
		id := lastID + 1
		_, err = tx.ExecContext(ctx, "INSERT INTO pelanggan (id_pelanggan,nama,email) VALUES (?,?,?)", id, name, email)
		if err != nil {
			fail(err)
			return
		}
		created, err := tx.ExecContext(ctx, "INSERT INTO users (id_pelanggan,username,password_hash,role) VALUES (?,?,?,'pelanggan')", id, username, string(hash))
		if err != nil {
			fail(err)
			return
		}
		uid, err := created.LastInsertId()
		if err != nil {
			fail(err)
			return
		}
		if _, err = tx.ExecContext(ctx, "INSERT INTO audit_log(id_user,aktivitas,nama_tabel,id_record) VALUES(?,'REGISTER','users',?)", uid, uid); err != nil {
			fail(err)
			return
		}
		if err = tx.Commit(); err != nil {
			fail(err)
			return
		}
		c.JSON(201, gin.H{"message": "Account created."})
	}
}
