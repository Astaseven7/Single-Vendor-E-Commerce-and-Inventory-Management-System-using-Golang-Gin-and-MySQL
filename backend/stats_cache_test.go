package main

import (
	"context"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
)

func TestStatsCacheIsolation(t *testing.T) {
	cache := newStatsCache()
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	k := statsKey{1, "admin", "today"}
	var calls atomic.Int32
	var group sync.WaitGroup
	for range 100 {
		group.Go(func() {
			v, finish, err := cache.acquire(ctx, k)
			if err != nil {
				t.Error(err)
				return
			}
			if finish != nil {
				calls.Add(1)
				time.Sleep(5 * time.Millisecond)
				finish(gin.H{"count": 7})
			} else if v["count"] != 7 {
				t.Error("invalid result")
			}
		})
	}
	group.Wait()
	if calls.Load() != 1 {
		t.Fatal("duplicate refresh")
	}
	for _, key := range []statsKey{{2, "admin", "today"}, {1, "super_admin", "today"}, {1, "admin", "yesterday"}} {
		_, finish, err := cache.acquire(ctx, key)
		if err != nil || finish == nil {
			t.Fatal("shared cache key")
		}
		finish(nil)
	}
	dashboardRevision.Add(1)
	_, finish, err := cache.acquire(ctx, k)
	if err != nil || finish == nil {
		t.Fatal("stale hit")
	}
	dashboardRevision.Add(1)
	finish(gin.H{"count": 8})
	_, finish, err = cache.acquire(ctx, k)
	if err != nil || finish == nil {
		t.Fatal("published invalidated result")
	}
	finish(nil)
}
