import request from "../../utils/request";

export async function loginDetails(params: any) {
  return request.post("/server/api/auth/login", params);
}

export async function registerDetails(params: any) {
  return request.post("/server/api/auth/register", params);
}

export async function forgotPasswordRequest(params: { email: string }) {
  return request.post("/server/api/auth/forgot-password", params);
}

export async function resetPasswordRequest(params: { token: string; newPassword: string }) {
  return request.post("/server/api/auth/reset-password", params);
}
