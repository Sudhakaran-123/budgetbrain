import request from "../../utils/request";

export const refreshToken = async () => {
  const response = await request.post("/server/api/auth/refresh");
  return response.data;
};
