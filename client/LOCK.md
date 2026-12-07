# Site lock

The web app can sit behind a password prompt (HTTP basic auth, done by nginx).
It is off by default.

## Lock

    openssl passwd -apr1        # type the password, copy the line it prints
    cd ~/kac/client
    fly secrets set -a kiwiasianclub-web SITE_LOCK="Kiwi Asian Club preview" LOCK_USERS='team:PASTE_HASH_HERE'

Several logins: put them in LOCK_USERS on separate lines (name:hash each).

## Unlock

    fly secrets unset -a kiwiasianclub-web SITE_LOCK LOCK_USERS

Both changes restart the web machine; no rebuild is needed.
The /privacy page and /assets/ stay public while locked.
