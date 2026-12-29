"""Preserve the deployed history across daily measurements and full site releases."""
import argparse
from datetime import datetime
from pathlib import Path

from measure import SHANGHAI, read_history, save_history


def merge(previous, incoming, output):
    if not incoming.is_file():
        raise ValueError("missing new performance summary")
    rows = read_history(previous) + read_history(incoming)
    save_history(output, rows, datetime.now(SHANGHAI).date())


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ("previous", "incoming", "output"):
        parser.add_argument(name, type=Path)
    args = parser.parse_args()
    merge(args.previous, args.incoming, args.output)
