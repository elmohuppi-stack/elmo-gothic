"""Kleine Rechenhilfen für Knochen: Quaternionen als (x, y, z, w), Vektoren als Tupel."""
import math


def add(a, b):
    return tuple(x + y for x, y in zip(a, b))


def sub(a, b):
    return tuple(x - y for x, y in zip(a, b))


def scale(a, s):
    return tuple(x * s for x in a)


def dot(a, b):
    return sum(x * y for x, y in zip(a, b))


def cross(a, b):
    return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])


def length(a):
    return math.sqrt(dot(a, a))


def norm(a):
    return scale(a, 1 / max(length(a), 1e-9))


def lerp(a, b, t):
    return tuple(x + (y - x) * t for x, y in zip(a, b))


def mul(a, b):
    ax, ay, az, aw = a
    bx, by, bz, bw = b
    return (
        aw * bx + ax * bw + ay * bz - az * by,
        aw * by - ax * bz + ay * bw + az * bx,
        aw * bz + ax * by - ay * bx + az * bw,
        aw * bw - ax * bx - ay * by - az * bz,
    )


def inv(q):
    return (-q[0], -q[1], -q[2], q[3])


def rotate(q, v):
    return mul(mul(q, (*v, 0.0)), inv(q))[:3]


def axis_angle(axis, degrees):
    half = math.radians(degrees) / 2
    return (*scale(norm(axis), math.sin(half)), math.cos(half))


def slerp(a, b, t):
    d = dot(a, b)
    if d < 0:
        b, d = scale(b, -1), -d
    if d > 0.9995:
        return norm(lerp(a, b, t))
    angle = math.acos(d)
    return norm(add(scale(a, math.sin((1 - t) * angle)), scale(b, math.sin(t * angle))))


def from_axes(x, y, z):
    """Drehung, deren lokale Achsen auf die drei rechtwinkligen Vektoren zeigen."""
    m00, m10, m20 = x
    m01, m11, m21 = y
    m02, m12, m22 = z
    trace = m00 + m11 + m22
    if trace > 0:
        s = math.sqrt(trace + 1) * 2
        return ((m21 - m12) / s, (m02 - m20) / s, (m10 - m01) / s, s / 4)
    if m00 > m11 and m00 > m22:
        s = math.sqrt(1 + m00 - m11 - m22) * 2
        return (s / 4, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s)
    if m11 > m22:
        s = math.sqrt(1 + m11 - m00 - m22) * 2
        return ((m01 + m10) / s, s / 4, (m12 + m21) / s, (m02 - m20) / s)
    s = math.sqrt(1 + m22 - m00 - m11) * 2
    return ((m02 + m20) / s, (m12 + m21) / s, s / 4, (m10 - m01) / s)


def frame(primary, secondary):
    """Achsenkreuz: erste Achse genau, zweite so gut es geht."""
    a = norm(primary)
    b = norm(sub(secondary, scale(a, dot(a, secondary))))
    return from_axes(a, b, cross(a, b))


def twist(q, axis):
    """Anteil der Drehung um eine lokale Achse."""
    d = dot(q[:3], axis)
    return norm((*scale(axis, d), q[3])) if abs(d) + abs(q[3]) > 1e-6 else (0.0, 0.0, 0.0, 1.0)
