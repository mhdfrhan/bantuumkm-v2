package pulse

import (
	"bufio"
	"os"
	"strconv"
	"strings"
	"syscall"
)

func ram() *Use {
	f, err := os.Open("/proc/meminfo")
	if err != nil {
		return nil
	}
	defer f.Close()
	var total, free uint64
	for s := bufio.NewScanner(f); s.Scan(); {
		p := strings.Fields(s.Text())
		if len(p) < 2 {
			continue
		}
		n, _ := strconv.ParseUint(p[1], 10, 64)
		switch p[0] {
		case "MemTotal:":
			total = n * 1024
		case "MemAvailable:":
			free = n * 1024
		}
	}
	if total == 0 || free > total {
		return nil
	}
	return &Use{total - free, total}
}

func disk() *Use {
	var s syscall.Statfs_t
	if syscall.Statfs(".", &s) != nil || s.Blocks == 0 {
		return nil
	}
	size := uint64(s.Bsize)
	return &Use{(s.Blocks - s.Bavail) * size, s.Blocks * size}
}

func cpuTimes() (busy, idle uint64, ok bool) {
	raw, err := os.ReadFile("/proc/stat")
	if err != nil {
		return 0, 0, false
	}
	line, _, _ := strings.Cut(string(raw), "\n")
	p := strings.Fields(line)
	if len(p) < 9 || p[0] != "cpu" {
		return 0, 0, false
	}
	// user nice system idle iowait irq softirq steal. Sisanya sudah termasuk di user.
	for i, x := range p[1:9] {
		n, _ := strconv.ParseUint(x, 10, 64)
		if i == 3 || i == 4 {
			idle += n
		} else {
			busy += n
		}
	}
	return busy, idle, true
}
