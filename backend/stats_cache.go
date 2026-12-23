package main

import (
	"context"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
)

type statsKey struct {
	user         int
	role, period string
}
type statsEntry struct {
	revision uint64
	expires  time.Time
	value    gin.H
}
type statsCache struct {
	mu      sync.Mutex
	entries map[statsKey]statsEntry
	loading map[statsKey]chan struct{}
	slots   chan struct{}
}

func newStatsCache() *statsCache {
	return &statsCache{entries: make(map[statsKey]statsEntry), loading: make(map[statsKey]chan struct{}), slots: make(chan struct{}, 2)}
}

// A miss owns one refresh. Waiters recheck the revision after wakeup.
// Never hold the mutex during SQL, network I/O or a wait for capacity.
func (s *statsCache) acquire(ctx context.Context, k statsKey) (gin.H, func(gin.H), error) {
	for {
		if err := ctx.Err(); err != nil {
			return nil, nil, err
		}
		s.mu.Lock()
		rev := dashboardRevision.Load()
		if e, ok := s.entries[k]; ok && e.revision == rev && time.Now().Before(e.expires) {
			s.mu.Unlock()
			return e.value, nil, nil
		}
		if wait := s.loading[k]; wait != nil {
			s.mu.Unlock()
			select {
			case <-wait:
				continue
			case <-ctx.Done():
				return nil, nil, ctx.Err()
			}
		}
		done := make(chan struct{})
		s.loading[k] = done
		s.mu.Unlock()
		finish := func(value gin.H) {
			s.mu.Lock()
			defer s.mu.Unlock()
			delete(s.loading, k)
			close(done)
			if value == nil || rev != dashboardRevision.Load() {
				return
			}
			if len(s.entries) >= 64 {
				var oldest statsKey
				var expiry time.Time
				for key, e := range s.entries {
					if expiry.IsZero() || e.expires.Before(expiry) {
						oldest, expiry = key, e.expires
					}
				}
				delete(s.entries, oldest)
			}
			s.entries[k] = statsEntry{rev, time.Now().Add(45 * time.Second), value}
		}
		select {
		case s.slots <- struct{}{}:
			return nil, func(v gin.H) { <-s.slots; finish(v) }, nil
		case <-ctx.Done():
			finish(nil)
			return nil, nil, ctx.Err()
		}
	}
}
