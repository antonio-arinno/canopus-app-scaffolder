export interface UserView {
  readonly id: number;
  readonly username: string;
  readonly email: string;
  readonly displayName: string;
  readonly roles: readonly string[];
}

export interface RegistrationRequest {
  readonly companyName: string;
  readonly username: string;
  readonly email: string;
  readonly displayName: string;
  readonly password: string;
}

export interface LoginRequest {
  readonly username: string;
  readonly password: string;
}

export interface IdentityRequest {
  readonly username: string;
  readonly email: string;
  readonly displayName: string;
  readonly password?: string;
}

export interface PasswordChangeRequest {
  readonly currentPassword: string;
  readonly newPassword: string;
}
