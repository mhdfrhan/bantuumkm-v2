//go:build !linux && !windows

package pulse

func ram() *Use                              { return nil }
func disk() *Use                             { return nil }
func cpuTimes() (busy, idle uint64, ok bool) { return 0, 0, false }
