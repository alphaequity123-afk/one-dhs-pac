"""
Presses real keys on the X display the application is shown on (the XTEST extension), for the end-to-end run on Linux.
A key press made this way reaches the application as one from a keyboard does, so the menu's own keys can be checked;
a key press sent into the page by the test tool never reaches the menu.

Usage: python3 x-keys.py <x> <y> <chord>     for example: python3 x-keys.py 600 400 ctrl+n
The pointer is put at x, y first, so the window there has the keyboard.
"""
import ctypes
import sys
import time

NAMES = {"ctrl": "Control_L", "shift": "Shift_L", "alt": "Alt_L", "plus": "plus", "equal": "equal", "minus": "minus"}

x11 = ctypes.cdll.LoadLibrary("libX11.so.6")
xtst = ctypes.cdll.LoadLibrary("libXtst.so.6")
x11.XOpenDisplay.restype = ctypes.c_void_p
x11.XOpenDisplay.argtypes = [ctypes.c_char_p]
x11.XStringToKeysym.restype = ctypes.c_ulong
x11.XStringToKeysym.argtypes = [ctypes.c_char_p]
x11.XKeysymToKeycode.restype = ctypes.c_ubyte
x11.XKeysymToKeycode.argtypes = [ctypes.c_void_p, ctypes.c_ulong]
x11.XFlush.argtypes = [ctypes.c_void_p]
x11.XCloseDisplay.argtypes = [ctypes.c_void_p]
xtst.XTestFakeKeyEvent.argtypes = [ctypes.c_void_p, ctypes.c_uint, ctypes.c_int, ctypes.c_ulong]
xtst.XTestFakeMotionEvent.argtypes = [ctypes.c_void_p, ctypes.c_int, ctypes.c_int, ctypes.c_int, ctypes.c_ulong]

display = x11.XOpenDisplay(None)
if not display:
    sys.exit("No X display to press keys on.")
xtst.XTestFakeMotionEvent(display, -1, int(sys.argv[1]), int(sys.argv[2]), 0)
x11.XFlush(display)
time.sleep(0.15)
codes = []
for part in sys.argv[3].split("+"):
    code = x11.XKeysymToKeycode(display, x11.XStringToKeysym(NAMES.get(part, part).encode()))
    if not code:
        sys.exit("No key named " + part)
    codes.append(code)
for code in codes:
    xtst.XTestFakeKeyEvent(display, code, 1, 0)
    x11.XFlush(display)
    time.sleep(0.03)
for code in reversed(codes):
    xtst.XTestFakeKeyEvent(display, code, 0, 0)
    x11.XFlush(display)
    time.sleep(0.03)
x11.XCloseDisplay(display)
