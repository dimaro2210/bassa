"""Reads what we must know about an MP4 before keeping it: its length, and whether it says where it was filmed."""
import struct

# How phones write the place into a video.
PLACE_MARKS = (b"\xa9xyz", b"loci", b"com.apple.quicktime.location")
MOST_MOOV = 8 * 1024 * 1024


class NotAVideo(ValueError):
    pass


def _boxes(data, start: int, end: int):
    while start + 8 <= end:
        size, kind = struct.unpack(">I4s", data[start : start + 8])
        head = 8
        if size == 1 and start + 16 <= end:
            size, head = struct.unpack(">Q", data[start + 8 : start + 16])[0], 16
        elif size == 0:
            size = end - start
        if size < head:
            raise NotAVideo
        yield kind, start + head, min(start + size, end)
        start += size


def look_inside(file) -> tuple[float, bool]:
    """(seconds, whether it holds a place). Raises NotAVideo."""
    file.seek(0, 2)
    end, at, moov = file.tell(), 0, None
    while at + 8 <= end:
        file.seek(at)
        head = file.read(16)
        size, kind = struct.unpack(">I4s", head[:8])
        if size == 1 and len(head) == 16:
            size = struct.unpack(">Q", head[8:16])[0]
        elif size == 0:
            size = end - at
        if size < 8:
            raise NotAVideo
        if at == 0 and kind != b"ftyp":
            raise NotAVideo
        if kind == b"moov":
            if size > MOST_MOOV:
                raise NotAVideo
            file.seek(at)
            moov = file.read(size)
            break
        at += size
    file.seek(0)
    if moov is None:
        raise NotAVideo
    seconds, pictures = 0.0, False
    try:
        for kind, start, stop in _boxes(moov, 8, len(moov)):
            if kind == b"mvhd":
                if moov[start] == 1:
                    scale, length = struct.unpack(">IQ", moov[start + 20 : start + 32])
                else:
                    scale, length = struct.unpack(">II", moov[start + 12 : start + 20])
                seconds = length / scale
            elif kind == b"trak":
                pictures = pictures or b"vmhd" in moov[start:stop]
    except (struct.error, ZeroDivisionError, IndexError) as error:
        raise NotAVideo from error
    if not seconds or not pictures:
        raise NotAVideo
    return seconds, any(mark in moov for mark in PLACE_MARKS)
