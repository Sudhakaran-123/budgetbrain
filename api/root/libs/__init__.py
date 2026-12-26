import re

from root.db import mongo
from random import choice
import string
from slugify import slugify
from flask_bcrypt import Bcrypt

bcrypt = Bcrypt()

mdb = mongo.db


def verifyPassword(bcryptPasswordHash, password):
    return bcrypt.check_password_hash(bcryptPasswordHash, password)


def bcryptPasswordHash(password):
    return bcrypt.generate_password_hash(password).decode("utf-8")

def numGenerator(size=6, chars=string.digits):
    return "".join(choice(chars) for x in range(size))


def alphaNumGenerator(size=4, chars="ABCDEFGHJKLMNPQRSTUVWYZ123456789"):
    return "".join(choice(chars) for x in range(size))


def uniqueId(digit=4, isNum=False, ref={}, prefix=None, suffix=None):
    _id = numGenerator(digit) if isNum else alphaNumGenerator(digit)

    if prefix is not None:
        _id = f"{prefix}{_id}"

    if suffix is not None:
        _id = f"{_id}{suffix}"

    mUniqueIds = mdb.uuid
    data = mUniqueIds.find_one({"_id": _id})

    if data and "_id" in data:
        return uniqueId(digit, isNum, ref, prefix, suffix)
    else:
        mUniqueIds.insert_one(
            {
                "_id": _id,
                **ref,
            }
        )
        return _id


def getUidPrefixFromName(fullName, shortName="", isUser=True):
    maxLength = 3
    if not shortName and not isUser:
        shortName = [s[0] for s in f"{fullName}".split()]

    fullName = f"{fullName}".upper()
    shortName = f"{shortName}".upper()

    uidPrefix = (
        f"{shortName}"
        if shortName and shortName != "" and len(shortName) >= maxLength
        else f"{fullName}"
    )

    regexPattern = "[^ABCDEFGHJKLMNPQRSTUVWYZ1234maxLength6789]+"
    uidPrefix = re.sub(regexPattern, "", uidPrefix)

    uidPrefixLength = len(uidPrefix)

    if len(uidPrefix) < maxLength:
        uidPrefix = f"{uidPrefix}{alphaNumGenerator(maxLength-uidPrefixLength)}"

    return (slugify(uidPrefix)[:maxLength]).upper()
