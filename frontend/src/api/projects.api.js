import apiClient from "./client";

export async function fetchProjects() {
  const response = await apiClient.get("/projects");
  return response.data;
}

export async function fetchProjectById(projectId) {
  const response = await apiClient.get(`/projects/${projectId}`);
  return response.data;
}

export async function createProject(payload) {
  const response = await apiClient.post("/projects", payload);
  return response.data;
}

export async function fetchProjectPosts(projectId) {
  const response = await apiClient.get(`/projects/${projectId}/posts`);
  return response.data;
}

export async function scrapePostUrl(projectId, postUrl) {
  const response = await apiClient.post(`/projects/${projectId}/scrape`, {
    post_url: postUrl,
  });
  return response.data;
}
