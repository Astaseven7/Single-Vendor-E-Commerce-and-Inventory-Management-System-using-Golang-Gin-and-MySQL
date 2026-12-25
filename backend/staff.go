package main

import (
	"database/sql"
	"errors"
	"strconv"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/go-sql-driver/mysql"
	"golang.org/x/crypto/bcrypt"
)

func registerStaffRoutes(r *gin.Engine, db *sql.DB) {
	staff := r.Group("/api", requireAuth(db), requireRole("admin", "super_admin"))
	super := staff.Group("", requireRole("super_admin"))

	staff.GET("/suppliers", staffListWithSearch(db, `
		SELECT id_supplier, nama_supplier, alamat, telepon, email
		FROM supplier
		WHERE nama_supplier LIKE ?
		   OR email LIKE ?
		   OR id_supplier = ?
		ORDER BY
			CASE
				WHEN ? = '' THEN 0
				WHEN id_supplier = ? THEN 0
				WHEN nama_supplier = ? THEN 1
				WHEN nama_supplier LIKE ? THEN 2
				WHEN email = ? THEN 3
				ELSE 4
			END,
			id_supplier ASC
		LIMIT 21 OFFSET ?
	`, func(search string) []any {
		pattern := "%" + search + "%"
		var id any

		if n, err := strconv.Atoi(search); err == nil && n > 0 {
			id = n
		}

		return []any{
			pattern, pattern, id,
			search, id, search, search + "%", search,
		}
	}))

	staff.GET("/categories", staffList(db, `
		SELECT kategori,
		       COUNT(*) AS products,
		       SUM(stok) AS stock
		FROM produk
		WHERE kategori IS NOT NULL
		  AND kategori <> ''
		  AND (kategori LIKE ? OR kategori LIKE ?)
		GROUP BY kategori
		ORDER BY kategori
		LIMIT 21 OFFSET ?
	`))

	super.GET("/settings", func(c *gin.Context) {
		var schema, version string

		if db.QueryRowContext(
			c.Request.Context(),
			"SELECT DATABASE(),VERSION()",
		).Scan(&schema, &version) != nil {
			staffError(c)
			return
		}

		c.JSON(200, gin.H{
			"database":           schema,
			"mysql_version":      version,
			"pool_limit":         db.Stats().MaxOpenConnections,
			"connections_in_use": db.Stats().InUse,
		})
	})

	// Admin Management: search by username or ID.
	super.GET("/admins", staffListWithSearch(db, `
		SELECT id_user, username, role, is_active, created_at
		FROM users
		WHERE role = 'admin'
		  AND (username LIKE ? OR id_user = ?)
		ORDER BY id_user
		LIMIT 21 OFFSET ?
	`, accountSearchArgs))

	// User Management: search by username, ID, or role.
	super.GET("/users", staffListWithSearch(db, `
		SELECT id_user, username, role, is_active, created_at
		FROM users
		WHERE username LIKE ?
		   OR id_user = ?
		   OR role LIKE ?
		ORDER BY id_user
		LIMIT 21 OFFSET ?
	`, func(search string) []any {
		return append(
			accountSearchArgs(search),
			"%"+search+"%",
		)
	}))

	super.GET("/roles", staffList(db, `
		SELECT r.role,
		       COUNT(u.id_user) AS accounts,
		       COALESCE(SUM(u.is_active), 0) AS active
		FROM (
			SELECT 'pelanggan' role
			UNION ALL
			SELECT 'admin'
			UNION ALL
			SELECT 'super_admin'
		) r
		LEFT JOIN users u ON r.role = u.role
		WHERE r.role LIKE ? OR r.role LIKE ?
		GROUP BY r.role
		ORDER BY r.role
		LIMIT 21 OFFSET ?
	`))

	super.GET("/audit", staffListWithSearch(db, auditListSQL, auditSearchArgs))

	staff.POST("/suppliers", supplierChange(db))
	staff.PUT("/suppliers/:id", supplierChange(db))
	staff.DELETE("/suppliers/:id", supplierChange(db))

	staff.PUT("/categories", renameCategory(db))
	staff.PUT("/penjualan/:id/status", orderStatus(db))

	super.POST("/admins", newAdmin(db))
	super.PUT("/users/:id/access", accountAccess(db))

	staff.PUT("/staff/password", changePassword(db))
}

func staffError(c *gin.Context) {
	c.JSON(503, gin.H{
		"message": "Database operation unavailable. Check service permissions.",
	})
}

func invalidStaff(c *gin.Context) {
	c.JSON(400, gin.H{
		"message": "Check the supplied fields.",
	})
}

const auditListSQL = `
	SELECT a.id_log,
	       DATE_FORMAT(a.waktu,'%Y-%m-%d %H:%i:%s') AS waktu,
	       u.username,
	       a.aktivitas,
	       a.nama_tabel,
	       a.id_record
	FROM audit_log a
	JOIN users u USING(id_user)
	WHERE a.id_log = ?
	   OR a.id_record = ?
	   OR LOCATE(?,u.username) > 0
	   OR LOCATE(?,a.aktivitas) > 0
	   OR LOCATE(?,a.nama_tabel) > 0
	   OR LOCATE(?,DATE_FORMAT(a.waktu,'%Y-%m-%d %H:%i:%s')) > 0
	ORDER BY a.id_log DESC
	LIMIT 21 OFFSET ?
`

func auditSearchArgs(search string) []any {
	var id any

	if n, err := strconv.ParseInt(search, 10, 64); err == nil && n >= 0 {
		id = n
	}

	return []any{
		id,
		id,
		search,
		search,
		search,
		search,
	}
}

// Search arguments for Admin and User Management.
func accountSearchArgs(search string) []any {
	var id any

	if n, err := strconv.ParseInt(search, 10, 64); err == nil && n > 0 {
		id = n
	}

	return []any{
		"%" + search + "%",
		id,
	}
}

func staffList(db *sql.DB, query string) gin.HandlerFunc {
	return staffListWithSearch(
		db,
		query,
		func(search string) []any {
			pattern := "%" + search + "%"

			return []any{
				pattern,
				pattern,
			}
		},
	)
}

func staffListWithSearch(
	db *sql.DB,
	query string,
	argsFor func(string) []any,
) gin.HandlerFunc {

	return func(c *gin.Context) {
		page, e := strconv.Atoi(c.DefaultQuery("page", "1"))
		search := strings.TrimSpace(c.Query("search"))

		if e != nil || page < 1 || page > 100000 || len(search) > 150 {
			invalidStaff(c)
			return
		}

		args := append(argsFor(search), (page-1)*20)

		rows, e := db.QueryContext(
			c.Request.Context(),
			query,
			args...,
		)

		if e != nil {
			staffError(c)
			return
		}

		defer rows.Close()

		names, e := rows.Columns()

		if e != nil {
			staffError(c)
			return
		}

		data := make([]gin.H, 0, 21)

		for rows.Next() {
			values := make([]sql.NullString, len(names))
			dest := make([]any, len(names))

			for i := range values {
				dest[i] = &values[i]
			}

			if rows.Scan(dest...) != nil {
				staffError(c)
				return
			}

			row := gin.H{}

			for i, k := range names {
				row[k] = values[i].String
			}

			data = append(data, row)
		}

		if rows.Err() != nil {
			staffError(c)
			return
		}

		more := len(data) > 20

		if more {
			data = data[:20]
		}

		c.JSON(200, gin.H{
			"page":     page,
			"has_next": more,
			"data":     data,
		})
	}
}

// Mutations and audit records must commit together.
func staffWrite(
	c *gin.Context,
	db *sql.DB,
	table string,
	action string,
	id int64,
	fn func(*sql.Tx) (int64, error),
) {
	ctx := c.Request.Context()

	tx, e := db.BeginTx(ctx, nil)

	if e != nil {
		staffError(c)
		return
	}

	defer tx.Rollback()

	result, e := fn(tx)

	if e != nil {
		var mysqlErr *mysql.MySQLError

		if errors.Is(e, sql.ErrNoRows) {
			c.JSON(409, gin.H{
				"message": "Missing, unchanged or conflicting record.",
			})

		} else if errors.As(e, &mysqlErr) {

			switch mysqlErr.Number {

			case 1062:
				message := "ID or unique value already exists."

				if strings.Contains(
					mysqlErr.Message,
					"uq_supplier_email",
				) {
					message = "Supplier email already exists."
				}

				c.JSON(409, gin.H{
					"message": message,
				})

			case 1451:
				c.JSON(409, gin.H{
					"message": "Cannot delete a record that has related transactions.",
				})

			case 1452:
				c.JSON(409, gin.H{
					"message": "Referenced record does not exist.",
				})

			default:
				staffError(c)
			}

		} else {
			staffError(c)
		}

		return
	}

	if result > 0 {
		id = result
	}

	user := c.MustGet("user").(User)

	_, e = tx.ExecContext(
		ctx,
		`INSERT INTO audit_log
		(id_user,aktivitas,nama_tabel,id_record,detail)
		VALUES(?,?,?,?,?)`,
		user.ID,
		action,
		table,
		id,
		"Staff operation",
	)

	if e != nil || tx.Commit() != nil {
		staffError(c)
		return
	}

	code := 200

	if c.Request.Method == "POST" {
		code = 201
	}

	c.JSON(code, gin.H{
		"status": "success",
		"id":     id,
	})
}

func changed(r sql.Result, e error) (int64, error) {
	if e != nil {
		return 0, e
	}

	n, e := r.RowsAffected()

	if e == nil && n == 0 {
		e = sql.ErrNoRows
	}

	return 0, e
}

func supplierChange(db *sql.DB) gin.HandlerFunc {
	return func(c *gin.Context) {

		var b struct {
			ID      int32  `json:"id_supplier"`
			Name    string `json:"nama_supplier" binding:"required,max=100"`
			Email   string `json:"email" binding:"required,email,max=150"`
			Phone   string `json:"telepon" binding:"max=30"`
			Address string `json:"alamat" binding:"max=255"`
		}

		method := c.Request.Method

		if method != "DELETE" &&
			(c.ShouldBindJSON(&b) != nil ||
				strings.TrimSpace(b.Name) == "") {

			invalidStaff(c)
			return
		}

		id := int64(b.ID)

		if method != "POST" {
			id, _ = strconv.ParseInt(
				c.Param("id"),
				10,
				32,
			)
		}

		if id <= 0 {
			invalidStaff(c)
			return
		}

		ctx := c.Request.Context()

		staffWrite(
			c,
			db,
			"supplier",
			method,
			id,
			func(tx *sql.Tx) (int64, error) {

				switch method {

				case "POST":

					return changed(tx.ExecContext(
						ctx,
						`INSERT INTO supplier
						(id_supplier,nama_supplier,email,telepon,alamat)
						VALUES(?,?,?,?,?)`,
						id,
						b.Name,
						b.Email,
						b.Phone,
						b.Address,
					))

				case "PUT":

					return changed(tx.ExecContext(
						ctx,
						`UPDATE supplier
						SET nama_supplier=?,
						    email=?,
						    telepon=?,
						    alamat=?
						WHERE id_supplier=?`,
						b.Name,
						b.Email,
						b.Phone,
						b.Address,
						id,
					))

				default:

					return changed(tx.ExecContext(
						ctx,
						"DELETE FROM supplier WHERE id_supplier=?",
						id,
					))
				}
			},
		)
	}
}

func renameCategory(db *sql.DB) gin.HandlerFunc {
	return func(c *gin.Context) {

		var b struct {
			Old  string `binding:"required,max=100"`
			Name string `binding:"required,max=100"`
		}

		if c.ShouldBindJSON(&b) != nil ||
			strings.TrimSpace(b.Old) == "" ||
			strings.TrimSpace(b.Name) == "" {

			invalidStaff(c)
			return
		}

		staffWrite(
			c,
			db,
			"produk",
			"RENAME_CATEGORY",
			0,
			func(tx *sql.Tx) (int64, error) {

				return changed(tx.ExecContext(
					c.Request.Context(),
					"UPDATE produk SET kategori=? WHERE kategori=?",
					strings.TrimSpace(b.Name),
					strings.TrimSpace(b.Old),
				))
			},
		)
	}
}

func orderStatus(db *sql.DB) gin.HandlerFunc {
	return func(c *gin.Context) {

		var b struct {
			Status string
		}

		id, e := strconv.ParseInt(
			c.Param("id"),
			10,
			64,
		)

		if e != nil ||
			id < 1 ||
			c.ShouldBindJSON(&b) != nil ||
			(b.Status != "Selesai" &&
				b.Status != "Dibatalkan") {

			invalidStaff(c)
			return
		}

		ctx := c.Request.Context()

		staffWrite(
			c,
			db,
			"penjualan",
			b.Status,
			id,
			func(tx *sql.Tx) (int64, error) {

				var product, qty int64

				e := tx.QueryRowContext(
					ctx,
					`SELECT id_produk,jumlah
					FROM penjualan
					WHERE id_penjualan=?
					  AND status='Diproses'
					FOR UPDATE`,
					id,
				).Scan(&product, &qty)

				if e != nil {
					return 0, e
				}

				if b.Status == "Dibatalkan" {

					if _, e = tx.ExecContext(
						ctx,
						"UPDATE produk SET stok=stok+? WHERE id_produk=?",
						qty,
						product,
					); e != nil {

						return 0, e
					}
				}

				return changed(tx.ExecContext(
					ctx,
					"UPDATE penjualan SET status=? WHERE id_penjualan=?",
					b.Status,
					id,
				))
			},
		)
	}
}

func newAdmin(db *sql.DB) gin.HandlerFunc {
	return func(c *gin.Context) {

		var b LoginRequest

		if c.ShouldBindJSON(&b) != nil ||
			!validUsername.MatchString(b.Username) ||
			len(b.Password) < 12 ||
			len(b.Password) > 72 {

			invalidStaff(c)
			return
		}

		hash, e := bcrypt.GenerateFromPassword(
			[]byte(b.Password),
			bcrypt.DefaultCost,
		)

		if e != nil {
			invalidStaff(c)
			return
		}

		staffWrite(
			c,
			db,
			"users",
			"CREATE_ADMIN",
			0,
			func(tx *sql.Tx) (int64, error) {

				r, e := tx.ExecContext(
					c.Request.Context(),
					`INSERT INTO users
					(username,password_hash,role)
					VALUES(?,?,'admin')`,
					b.Username,
					hash,
				)

				if e != nil {
					return 0, e
				}

				return r.LastInsertId()
			},
		)
	}
}

func endUserSessions(id int64) {

	sessionMu.Lock()
	defer sessionMu.Unlock()

	for key, s := range sessions {

		if int64(s.UserID) == id {
			delete(sessions, key)
		}
	}
}

func accountAccess(db *sql.DB) gin.HandlerFunc {
	return func(c *gin.Context) {

		var b struct {
			Active *bool
		}

		id, e := strconv.ParseInt(
			c.Param("id"),
			10,
			32,
		)

		if e != nil ||
			id <= 0 ||
			c.ShouldBindJSON(&b) != nil ||
			b.Active == nil {

			invalidStaff(c)
			return
		}

		action := "DISABLE"

		if *b.Active {
			action = "ENABLE"
		}

		staffWrite(
			c,
			db,
			"users",
			action,
			id,
			func(tx *sql.Tx) (int64, error) {

				return changed(tx.ExecContext(
					c.Request.Context(),
					`UPDATE users
					SET is_active=?
					WHERE id_user=?
					  AND role<>'super_admin'`,
					*b.Active,
					id,
				))
			},
		)

		if c.Writer.Status() == 200 {
			endUserSessions(id)
		}
	}
}

func changePassword(db *sql.DB) gin.HandlerFunc {
	return func(c *gin.Context) {

		var b struct {
			Current string
			Next    string
		}

		if c.ShouldBindJSON(&b) != nil ||
			len(b.Next) < 12 ||
			len(b.Next) > 72 ||
			b.Next == b.Current {

			invalidStaff(c)
			return
		}

		id := int64(c.MustGet("user").(User).ID)

		var old string

		ctx := c.Request.Context()

		if db.QueryRowContext(
			ctx,
			"SELECT password_hash FROM users WHERE id_user=?",
			id,
		).Scan(&old) != nil ||
			bcrypt.CompareHashAndPassword(
				[]byte(old),
				[]byte(b.Current),
			) != nil {

			c.JSON(403, gin.H{
				"message": "Current password not accepted.",
			})

			return
		}

		hash, e := bcrypt.GenerateFromPassword(
			[]byte(b.Next),
			bcrypt.DefaultCost,
		)

		if e != nil {
			invalidStaff(c)
			return
		}

		staffWrite(
			c,
			db,
			"users",
			"PASSWORD_CHANGE",
			id,
			func(tx *sql.Tx) (int64, error) {

				return changed(tx.ExecContext(
					ctx,
					`UPDATE users
					SET password_hash=?
					WHERE id_user=?
					  AND BINARY password_hash=?`,
					hash,
					id,
					old,
				))
			},
		)

		if c.Writer.Status() == 200 {
			endUserSessions(id)
		}
	}
}