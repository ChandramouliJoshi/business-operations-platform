import {
  IsString,
  Length,
  Matches,
  Validate,
  ValidatorConstraint,
  type ValidationArguments,
  type ValidatorConstraintInterface,
} from 'class-validator';

const passwordPattern = /^(?=.*[A-Z])(?=.*[a-z])(?=.*[0-9])(?=.*[^A-Za-z0-9]).+$/;

@ValidatorConstraint({ name: 'matchesResetPassword', async: false })
class MatchesResetPasswordConstraint implements ValidatorConstraintInterface {
  validate(value: unknown, args: ValidationArguments) {
    return value === (args.object as ResetPasswordDto).password;
  }

  defaultMessage() {
    return 'Password confirmation must match the new password.';
  }
}

export class ResetPasswordDto {
  @IsString()
  @Length(8, 128)
  @Matches(passwordPattern, {
    message:
      'Password must include an uppercase letter, a lowercase letter, a number, and a special character.',
  })
  password!: string;

  @IsString()
  @Validate(MatchesResetPasswordConstraint)
  passwordConfirmation!: string;

  @IsString()
  @Length(64, 64, { message: 'Reset token is invalid.' })
  token!: string;
}
