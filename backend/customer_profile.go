package main

import (
	"context"
	"database/sql"
	"errors"
	"github.com/gin-gonic/gin"
	"strings"
	"unicode/utf8"
)

type customerProfile struct {
	ID      int64  `json:"id_pelanggan"`
	Name    string `json:"name"`
	Email   string `json:"email"`
	Phone   string `json:"phone"`
	Address string `json:"address"`
	City    string `json:"city"`
	Postal  string `json:"postal"`
}

type profileStore interface {
	QueryRowContext(context.Context, string, ...any) *sql.Row
	ExecContext(context.Context, string, ...any) (sql.Result, error)
}

// Keep the shipping address readable in the existing alamat column.
func (p customerProfile) shippingAddress() string {
	return p.Address + "\nCity: " + p.City + "\nPostal Code: " + p.Postal
}

func loadCustomerProfile(ctx context.Context, db profileStore, id int64) (customerProfile, error) {
	p := customerProfile{ID: id}
	var phone, addr string
	err := db.QueryRowContext(ctx, "SELECT nama,COALESCE(email,''),COALESCE(telepon,''),COALESCE(alamat,'') FROM pelanggan WHERE id_pelanggan=?", id).Scan(&p.Name, &p.Email, &phone, &addr)
	if err != nil {
		return p, err
	}
	if strings.HasPrefix(phone, phonePrefix) {
		p.Phone, err = decryptPhone(phone)
	} else {
		p.Phone = phone
	}
	p.Address = addr
	if i := strings.LastIndex(addr, "\nCity: "); i >= 0 {
		if city, postal, ok := strings.Cut(addr[i+7:], "\nPostal Code: "); ok {
			p.Address, p.City, p.Postal = addr[:i], city, postal
		}
	}
	return p, err
}

func saveCustomerProfile(ctx context.Context, db profileStore, id int64, p customerProfile) error {
	phone, err := encryptPhone(p.Phone)
	if err != nil {
		return err
	}
	_, err = db.ExecContext(ctx, "UPDATE pelanggan SET nama=?,telepon=?,alamat=? WHERE id_pelanggan=?", p.Name, phone, p.shippingAddress(), id)
	return err
}

func customerProfileHandler(db *sql.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		c.Header("Cache-Control", "no-store")
		id := c.MustGet("user").(User).IDPelanggan
		if id == nil {
			c.JSON(403, gin.H{"message": "Customer account required."})
			return
		}
		ctx := c.Request.Context()
		if c.Request.Method == "PUT" {
			var p customerProfile
			if c.ContentType() != "application/json" || c.ShouldBindJSON(&p) != nil {
				c.JSON(400, gin.H{"message": "Invalid profile."})
				return
			}
			if p.ID != *id {
				c.JSON(409, gin.H{"message": "Account changed. Reload this page."})
				return
			}
			for _, field := range []*string{&p.Name, &p.Phone, &p.Address, &p.City, &p.Postal} {
				*field = strings.TrimSpace(*field)
				if *field == "" {
					c.JSON(400, gin.H{"message": "Complete all fields."})
					return
				}
			}
			if utf8.RuneCountInString(p.Name) > 100 || len(p.Phone) > 30 || strings.ContainsAny(p.City+p.Postal, "\r\n") || utf8.RuneCountInString(p.shippingAddress()) > 255 {
				c.JSON(400, gin.H{"message": "Use up to 100 characters for your name, 30 for your phone and 234 total for address, city and postal code."})
				return
			}
			tx, err := db.BeginTx(ctx, nil)
			if err != nil {
				staffError(c)
				return
			}
			defer tx.Rollback()
			if err = saveCustomerProfile(ctx, tx, *id, p); err == nil {
				_, err = tx.ExecContext(ctx, "INSERT INTO audit_log(id_user,aktivitas,nama_tabel,id_record) VALUES(?,'PROFILE_CHANGE','pelanggan',?)", c.MustGet("user").(User).ID, *id)
			}
			if err != nil || tx.Commit() != nil {
				c.JSON(500, gin.H{"message": "Unable to save profile."})
				return
			}
		}
		profile, err := loadCustomerProfile(ctx, db, *id)
		if errors.Is(err, sql.ErrNoRows) {
			c.JSON(404, gin.H{"message": "Profile not found."})
			return
		}
		if err != nil {
			c.JSON(500, gin.H{"message": "Unable to load profile."})
			return
		}
		c.JSON(200, profile)
	}
}
