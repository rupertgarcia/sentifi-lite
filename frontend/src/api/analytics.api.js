import client from "./client.js";

export const fetchProjectAnalytics = (projectId) =>
  client.get(`/projects/${projectId}/analytics`);
