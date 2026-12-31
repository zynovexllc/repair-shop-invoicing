#!/bin/sh
# Makes throwaway certificates for this one demo, so n8n accepts the pretend Google. Nothing leaves Docker.
set -e
cd /certs
[ -f google.crt ] && exit 0
openssl req -x509 -newkey rsa:2048 -nodes -days 2 -subj "/CN=Repair shop demo CA" -keyout ca.key -out ca.crt 2>/dev/null
openssl req -newkey rsa:2048 -nodes -subj "/CN=pretend google" -keyout google.key -out google.csr 2>/dev/null
echo "subjectAltName=DNS:sheets.googleapis.com,DNS:gmail.googleapis.com,DNS:www.googleapis.com" > san.txt
openssl x509 -req -in google.csr -CA ca.crt -CAkey ca.key -CAcreateserial -days 2 -extfile san.txt -out google.crt 2>/dev/null
rm ca.key
chmod 644 ca.crt google.crt google.key
