"""Check both the site and the age of its last weather update."""
import json
import sys
from datetime import datetime
from urllib.request import urlopen
from sources import PH


# Check the main document and both data timestamps from an independent machine.
def check(base):
    url = base.rstrip('/') + '/'
    with urlopen(url, timeout=20) as page:
        if b'id="dashboard"' not in page.read():
            raise ValueError('Unexpected home page')
    with urlopen(url + 'data/health.json', timeout=20) as response:
        health = json.load(response)
    print(health)
    for field in ['updated', 'oldest']:
        age = datetime.now(PH) - datetime.fromisoformat(health[field])
        if not -900 <= age.total_seconds() < 10800:
            raise ValueError('Stale or invalid ' + field)
    if health['missing'] or health['cyclone'] not in ('none', 'bulletin'):
        raise ValueError('Incomplete feed')


if __name__ == '__main__':
    try:
        check(sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8000/')
    except (OSError, ValueError, TypeError, KeyError) as error:
        sys.exit(str(error))
