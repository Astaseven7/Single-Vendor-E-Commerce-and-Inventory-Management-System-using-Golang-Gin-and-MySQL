package main

import (
	"net/http"
	"os"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
)

func corsMiddleware() gin.HandlerFunc {
	originAllowed := os.Getenv("FRONTEND_ORIGIN")
	if originAllowed == "" && gin.Mode() != gin.ReleaseMode {
		originAllowed = "http://127.0.0.1:5500"
	}
	return func(c *gin.Context) {
		c.Header("Vary", "Origin")
		c.Header("Cache-Control", "no-store")
		c.Header("X-Content-Type-Options", "nosniff")
		c.Header("X-Frame-Options", "DENY")
		c.Header("Referrer-Policy", "no-referrer")
		origin := c.GetHeader("Origin")
		if origin != "" && origin == originAllowed && origin != "null" {
			c.Header("Access-Control-Allow-Origin", origin)
			c.Header("Access-Control-Allow-Credentials", "true")
			c.Header("Access-Control-Expose-Headers", "X-Mono-Role")
			c.Header("Access-Control-Allow-Headers", "Content-Type, Accept, Idempotency-Key")
			c.Header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
		} else if origin != "" && c.Request.Method != "GET" && c.Request.Method != "HEAD" {
			c.AbortWithStatusJSON(403, gin.H{"message": "Origin ditolak"})
			return
		}
		if c.Request.Method == "OPTIONS" {
			c.AbortWithStatus(204)
			return
		}
		const maxBody = 1 << 20
		if c.Request.ContentLength > maxBody {
			c.AbortWithStatusJSON(413, gin.H{"message": "Request terlalu besar"})
			return
		}
		c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, maxBody)
		c.Next()
	}
}

// Fixed one-minute window. Limit map size even when addresses rotate.
// AUTH_RATE_LIMIT raises the limit for load tests, where one address plays many users.
func authThrottle() gin.HandlerFunc {
	limit := 20
	if n, err := strconv.Atoi(os.Getenv("AUTH_RATE_LIMIT")); err == nil && n > 0 {
		limit = n
	}
	var mu sync.Mutex
	counts := make(map[string]int)
	until := time.Now().Add(time.Minute)
	return func(c *gin.Context) {
		path := c.FullPath()
		if c.Request.Method != "POST" || (path != "/api/login" && path != "/api/register" && !strings.HasPrefix(path, "/api/recovery/")) {
			return
		}
		key := c.ClientIP() + ":" + path
		mu.Lock()
		if !time.Now().Before(until) {
			clear(counts)
			until = time.Now().Add(time.Minute)
		}
		limited := counts[key] >= limit || (counts[key] == 0 && len(counts) >= 10000)
		if !limited {
			counts[key]++
		}
		mu.Unlock()
		if limited {
			c.Header("Retry-After", "60")
			c.AbortWithStatusJSON(429, gin.H{"message": "Terlalu banyak percobaan. Coba lagi dalam satu menit."})
		}
	}
}
