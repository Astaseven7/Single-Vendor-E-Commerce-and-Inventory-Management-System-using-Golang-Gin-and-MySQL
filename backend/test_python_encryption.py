import os
import base64
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from dotenv import load_dotenv

load_dotenv(".env")

key = base64.b64decode(os.environ["AES_KEY"])
assert len(key) == 32

aes = AESGCM(key)
nonce = os.urandom(12)

encrypted = aes.encrypt(
    nonce,
    b"081234567890",
    None
)

print("enc:v1:" + base64.b64encode(
    nonce + encrypted
).decode("ascii"))