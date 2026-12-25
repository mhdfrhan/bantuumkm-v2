package pulse

import (
	"syscall"
	"unsafe"
)

var (
	kernel       = syscall.NewLazyDLL("kernel32.dll")
	memoryStatus = kernel.NewProc("GlobalMemoryStatusEx")
	diskSpace    = kernel.NewProc("GetDiskFreeSpaceExW")
	systemTimes  = kernel.NewProc("GetSystemTimes")
)

func ram() *Use {
	var m struct {
		size, load                                          uint32
		total, free, pageTotal, pageFree, vTotal, vFree, ex uint64
	}
	m.size = uint32(unsafe.Sizeof(m))
	if ok, _, _ := memoryStatus.Call(uintptr(unsafe.Pointer(&m))); ok == 0 || m.total == 0 {
		return nil
	}
	return &Use{m.total - m.free, m.total}
}

func disk() *Use {
	var free, total, all uint64
	at, _ := syscall.UTF16PtrFromString(".")
	if ok, _, _ := diskSpace.Call(uintptr(unsafe.Pointer(at)), uintptr(unsafe.Pointer(&free)), uintptr(unsafe.Pointer(&total)), uintptr(unsafe.Pointer(&all))); ok == 0 || total == 0 {
		return nil
	}
	return &Use{total - free, total}
}

func cpuTimes() (busy, idle uint64, ok bool) {
	var i, k, u syscall.Filetime
	if done, _, _ := systemTimes.Call(uintptr(unsafe.Pointer(&i)), uintptr(unsafe.Pointer(&k)), uintptr(unsafe.Pointer(&u))); done == 0 {
		return 0, 0, false
	}
	n := func(f syscall.Filetime) uint64 { return uint64(f.HighDateTime)<<32 | uint64(f.LowDateTime) }
	// Waktu kernel sudah termasuk waktu diam.
	return n(k) + n(u) - n(i), n(i), true
}
