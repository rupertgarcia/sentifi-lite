import apiClient from "./client";

export async function loginUser(credentialsOrUsername, password) {
  const payload =
    typeof credentialsOrUsername === "object" && credentialsOrUsername !== null
      ? credentialsOrUsername
      : { username: credentialsOrUsername, password };

  const response = await apiClient.post("/auth/login", payload);
  return response.data;
}
