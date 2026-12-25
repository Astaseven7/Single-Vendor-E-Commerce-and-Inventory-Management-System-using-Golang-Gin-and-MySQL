package main

import (
	"database/sql"
	"fmt"
	"net"
	"os"
	"time"

	"github.com/go-sql-driver/mysql"
	"github.com/joho/godotenv"
)

func connectDatabase() (*sql.DB, error) {
	var env map[string]string
	if os.Getenv("MONO_DOCKER") == "1" {
		env = make(map[string]string)
		for _, key := range []string{"DB_USER", "DB_PASSWORD", "DB_HOST", "DB_PORT", "DB_NAME"} {
			env[key] = os.Getenv(key)
			if env[key] == "" {
				return nil, fmt.Errorf("missing %s", key)
			}
		}
	} else {
		var err error
		env, err = godotenv.Read(".env")
		if err != nil {
			return nil, err
		}
	}

	config := mysql.NewConfig()
	config.User = env["DB_USER"]
	config.Passwd = env["DB_PASSWORD"]
	config.Net = "tcp"
	config.Addr = net.JoinHostPort(
		env["DB_HOST"],
		env["DB_PORT"],
	)
	config.DBName = env["DB_NAME"]
	config.ParseTime = true
	config.ReadTimeout = 90 * time.Second
	config.WriteTimeout = 10 * time.Second
	config.Timeout = 5 * time.Second

	connector, err := mysql.NewConnector(config)
	if err != nil {
		return nil, err
	}

	db := sql.OpenDB(connector)

	db.SetConnMaxIdleTime(2 * time.Minute)
	db.SetMaxOpenConns(25)
	// Retain the observed QA burst (17 sessions) without raising the open limit.
	db.SetMaxIdleConns(17)
	db.SetConnMaxLifetime(5 * time.Minute)

	if err := db.Ping(); err != nil {
		db.Close()
		return nil, err
	}

	return db, nil
}
