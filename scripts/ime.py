"""Exercise Windows IME only while the test Electron window owns focus."""
import ctypes
from ctypes import wintypes
import sys
import time

user = ctypes.windll.user32
user.GetForegroundWindow.restype = wintypes.HWND
user.GetWindowThreadProcessId.argtypes = [wintypes.HWND, ctypes.POINTER(wintypes.DWORD)]
pid = wintypes.DWORD()
target = int(sys.argv[2])
user.SetForegroundWindow(target)
time.sleep(.2)
if user.GetForegroundWindow() != target:
    rect = wintypes.RECT()
    user.GetWindowRect(target, ctypes.byref(rect))
    pos = wintypes.POINT(rect.left + 80, rect.top + 15)
    prev = wintypes.POINT()
    user.GetCursorPos(ctypes.byref(prev))
    if user.WindowFromPoint(pos) == target:
        user.SetCursorPos(pos.x, pos.y)
        user.mouse_event(2,0,0,0,0)
        user.mouse_event(4,0,0,0,0)
        user.SetCursorPos(prev.x, prev.y)
        time.sleep(.25)
for key in [0x16, *b"HENKANN", 32, 13]:
    user.GetWindowThreadProcessId(user.GetForegroundWindow(), ctypes.byref(pid))
    if user.GetForegroundWindow() != target or pid.value != int(sys.argv[1]):
        raise RuntimeError(f"Test window lost focus {pid.value} key {key}")
    user.keybd_event(key, 0, 0, 0)
    user.keybd_event(key, 0, 2, 0)
    time.sleep(0.14)
