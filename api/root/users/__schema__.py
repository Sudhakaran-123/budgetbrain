from marshmallow import Schema, ValidationError, fields, validate


class RegisterSchema(Schema):
    email = fields.Email(required=True, error_messages={"required": "Email is required"})
    password = fields.Str(
        required=True,
        validate=validate.Length(min=6, error="Password cannot be less than 6 characters"),
        error_messages={"required": "Password is required"},
    )
    fullName = fields.Str(
        required=True,
        validate=validate.Length(min=2, error="Full Name must be at least 2 characters"),
        error_messages={"required": "Full Name is required"},
    )
    currency = fields.Str(load_default="INR", allow_none=True)


class LoginSchema(Schema):
    email = fields.Email(required=True, error_messages={"required": "Email is required"})
    password = fields.Str(required=True, error_messages={"required": "Password is required"})


class CreateTransactionSchema(Schema):
    _id = fields.Str(load_default="new", allow_none=True)
    type = fields.Str(
        required=True,
        validate=validate.OneOf(["income", "expense"], error="Type must be either income or expense"),
    )
    amount = fields.Float(
        required=True,
        validate=validate.Range(min=0.01, error="Amount must be greater than 0"),
    )
    category = fields.Str(required=True, error_messages={"required": "Category is required"})
    description = fields.Str(load_default="", allow_none=True)
    date = fields.DateTime(required=True, error_messages={"required": "Date is required"})
    paymentMethod = fields.Str(load_default="UPI", allow_none=True)


class CreateBudgetSchema(Schema):
    _id = fields.Str(load_default="new", allow_none=True)
    budgetAmount = fields.Float(
        required=True,
        validate=validate.Range(min=1, error="Budget amount must be greater than 0"),
    )
    category = fields.Str(required=True, error_messages={"required": "Category is required"})
    year = fields.Int(
        required=True,
        validate=validate.Range(min=2000, max=2100, error="Valid year is required"),
    )
    month = fields.Int(
        required=True,
        validate=validate.Range(min=1, max=12, error="Month must be between 1 and 12"),
    )


class UpdateProfileSchema(Schema):
    fullName = fields.Str(required=False, validate=validate.Length(min=2))
    currency = fields.Str(required=False, validate=validate.OneOf(["INR", "USD", "EUR", "GBP"]))
    dateFormat = fields.Str(required=False, validate=validate.OneOf(["DD/MM/YYYY", "MM/DD/YYYY", "YYYY-MM-DD"]))
    theme = fields.Str(required=False, validate=validate.OneOf(["light", "dark", "system"]))
    timezone = fields.Str(required=False, validate=validate.Length(min=2, max=64))
    language = fields.Str(required=False, validate=validate.Length(min=2, max=16))
    notificationsEnabled = fields.Bool(required=False)
    aiConsent = fields.Bool(required=False)
    currentPassword = fields.Str(required=False)
    newPassword = fields.Str(required=False, validate=validate.Length(min=6))


class ForgotPasswordSchema(Schema):
    email = fields.Email(required=True, error_messages={"required": "Email is required"})


class ResetPasswordSchema(Schema):
    token = fields.Str(required=True, error_messages={"required": "Reset token is required"})
    newPassword = fields.Str(
        required=True,
        validate=validate.Length(min=6, error="Password must be at least 6 characters"),
        error_messages={"required": "New password is required"},
    )
