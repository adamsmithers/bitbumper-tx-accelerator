#!/usr/bin/env bash
set -e
chattr -R +i /var/www/bitbumper
echo "Locked /var/www/bitbumper (immutable). To update: run unlock_web.sh first."
