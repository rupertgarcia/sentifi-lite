import apiClient from "./client";

export async function fetchPostById(postId) {
  const response = await apiClient.get(`/posts/${postId}`);
  return response.data;
}

export async function fetchPostComments(postId) {
  const response = await apiClient.get(`/posts/${postId}/comments`);
  return response.data;
}

export async function updateCommentSentiment(commentId, sentiment) {
  const response = await apiClient.patch(`/comments/${commentId}/sentiment`, {
    sentiment,
  });
  return response.data;
}
