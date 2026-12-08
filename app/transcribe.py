"""Writes out what is said in one audio or video file, using the faster-whisper package on this computer.
Usage: python transcribe.py <file> [model] [auto|cpu]
Prints one line of JSON: {"text", "language", "seconds", "device"} or {"error"}. Nothing leaves the computer;
the first run downloads the speech model once."""
import json
import sys


def main():
    path = sys.argv[1]
    name = sys.argv[2] if len(sys.argv) > 2 else "small"
    device = "cpu" if len(sys.argv) > 3 and sys.argv[3] == "cpu" else "auto"
    try:
        from faster_whisper import WhisperModel
    except Exception as exc:  # the package is missing for this Python
        print(json.dumps({"error": "faster-whisper is not installed for this Python: " + str(exc)}))
        return 1
    try:
        model = WhisperModel(name, device=device, compute_type="auto" if device == "auto" else "int8")
        segments, info = model.transcribe(path, vad_filter=True, beam_size=5)
        text = " ".join(s.text.strip() for s in segments).strip()
        print(json.dumps({"text": text, "language": info.language, "seconds": round(info.duration, 1), "device": device}))
        return 0
    except Exception as exc:
        print(json.dumps({"error": str(exc)[:400]}))
        return 1


if __name__ == "__main__":
    sys.exit(main())
