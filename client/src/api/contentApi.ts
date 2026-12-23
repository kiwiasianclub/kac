import api from "./index";
import { getData } from "./earlyData";

export async function getContent(id: string) {
  return getData<{ content?: string } | null>(`/contents/${id}`);
}

export async function createContent(contentData: {
  _id: string;
  content: string;
}) {
  const res = api.post("/contents", contentData);
  return res.then((response) => response.data);
}

export async function updateContent(id: string, content: string) {
  const res = api.put(`/contents/${id}`, { content });
  return res.then((response) => response.data);
}

export async function deleteContent(id: string) {
  const res = api.delete(`/contents/${id}`);
  return res.then((response) => response.data);
}
