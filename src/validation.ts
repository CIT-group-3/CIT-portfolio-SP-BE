
import type {
  PasswordChangeRequest,
  RegistrationRequest,
  UsernameUpdateRequest,
  ValidationIssue,
} from "./dto/api.js";

export type { ValidationIssue };

// Validated request bodies have the same shape as the shared request DTOs.
export type RegistrationInput = RegistrationRequest;

  export function validateRegistration(
    body: unknown,
  ): {
    data?: RegistrationInput;
    issues: ValidationIssue[];
  } {
    const issues: ValidationIssue[] = [];

    if (
      typeof body !== "object" ||
      body === null ||
      Array.isArray(body)
    ) {
      return {
        issues: [
          {
            field: "body",
            message: "Request body must be a JSON object",
          },
        ],
      };
    }

    const input = body as Record<string, unknown>;

    let username: string | undefined;
    let password: string | undefined;

    if (typeof input.username !== "string") {
      issues.push({
        field: "username",
        message: "Username must be a string",
      });
    } else {
      username = input.username.trim().toLowerCase();

      if (!/^[a-z0-9_.-]{3,50}$/.test(username)) {
        issues.push({
          field: "username",
          message:
            "Username must be 3–50 characters and contain only letters, numbers, dots, underscores or hyphens",
        });
      }
    }

    if (typeof input.password !== "string") {
      issues.push({
        field: "password",
        message: "Password must be a string",
      });
    } else {
      password = input.password;

      if (password.length < 8 || password.length > 128) {
        issues.push({
          field: "password",
          message: "Password must be 8–128 characters long",
        });
      }
    }

    if (issues.length > 0 || username === undefined || password === undefined) {
      return { issues };
    }

    return {
      data: { username, password },
      issues: [],
    };
  }

  export function validateLogin(body: unknown): {
    data?: RegistrationInput;
    issues: ValidationIssue[];
  } {
    const issues: ValidationIssue[] = [];

    if (typeof body !== "object" || body === null || Array.isArray(body)) {
      return {
        issues: [
          { field: "body", message: "Request body must be a JSON object" },
        ],
      };
    }

    const input = body as Record<string, unknown>;

    let username: string | undefined;
    let password: string | undefined;

    if (typeof input.username !== "string") {
      issues.push({
        field: "username",
        message: "Username must be a string",
      });
    } else {
      username = input.username.trim().toLowerCase();

      if (!/^[a-z0-9_.-]{3,50}$/.test(username)) {
        issues.push({
          field: "username",
          message: "Invalid username",
        });
      }
    }

    if (typeof input.password !== "string") {
      issues.push({
        field: "password",
        message: "Password must be a string",
      });
    } else {
      password = input.password;

      if (password.length < 1 || password.length > 128) {
        issues.push({
          field: "password",
          message: "Password must be 1–128 characters long",
        });
      }
    }

    if (issues.length > 0 || username === undefined || password === undefined) {
      return { issues };
    }

    return {
      data: { username, password },
      issues: [],
    };
  }

  export type PasswordChangeInput = PasswordChangeRequest;

  export function validateUsernameUpdate(body: unknown): {
    data?: UsernameUpdateRequest;
    issues: ValidationIssue[];
  } {
    if (typeof body !== "object" || body === null || Array.isArray(body)) {
      return {
        issues: [
          { field: "body", message: "Request body must be a JSON object" },
        ],
      };
    }

    const input = body as Record<string, unknown>;

    if (typeof input.username !== "string") {
      return {
        issues: [
          { field: "username", message: "Username must be a string" },
        ],
      };
    }

    const username = input.username.trim().toLowerCase();

    if (!/^[a-z0-9_.-]{3,50}$/.test(username)) {
      return {
        issues: [
          {
            field: "username",
            message:
              "Username must be 3–50 characters and contain only letters, numbers, dots, underscores or hyphens",
          },
        ],
      };
    }

    return { data: { username }, issues: [] };
  }

  export function validatePasswordChange(body: unknown): {
    data?: PasswordChangeInput;
    issues: ValidationIssue[];
  } {
    if (typeof body !== "object" || body === null || Array.isArray(body)) {
      return {
        issues: [
          { field: "body", message: "Request body must be a JSON object" },
        ],
      };
    }

    const input = body as Record<string, unknown>;
    const issues: ValidationIssue[] = [];

    if (
      typeof input.currentPassword !== "string" ||
      input.currentPassword.length < 1 ||
      input.currentPassword.length > 128
    ) {
      issues.push({
        field: "currentPassword",
        message: "Current password must be 1–128 characters long",
      });
    }

    if (
      typeof input.newPassword !== "string" ||
      input.newPassword.length < 8 ||
      input.newPassword.length > 128
    ) {
      issues.push({
        field: "newPassword",
        message: "New password must be 8–128 characters long",
      });
    }

    if (issues.length > 0) {
      return { issues };
    }

    return {
      data: {
        currentPassword: input.currentPassword as string,
        newPassword: input.newPassword as string,
      },
      issues: [],
    };
  }
