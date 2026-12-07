import { SearchServiceError, type SearchErrorCode } from './types';

export async function fetchJson<T>(
  fetchImpl: typeof fetch,
  input: string,
  init: RequestInit,
  provider: string,
  errorCode: SearchErrorCode,
): Promise<T> {
  let response: Response;

  try {
    response = await fetchImpl(input, init);
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw error;
    }

    throw new SearchServiceError('NETWORK', `No pudimos conectarnos con ${provider}.`);
  }

  if (!response.ok) {
    throw new SearchServiceError(
      errorCode,
      `${provider} respondió con estado ${response.status}.`,
      { status: response.status },
    );
  }

  try {
    return (await response.json()) as T;
  } catch {
    throw new SearchServiceError(errorCode, `${provider} devolvió una respuesta inválida.`, {
      status: response.status,
    });
  }
}
