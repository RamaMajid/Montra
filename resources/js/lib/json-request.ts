export interface JsonErrorResult {
    ok: false;
    status: number;
    message: string;
    errors: Record<string, string[]>;
}

export interface JsonSuccessResult<T> {
    ok: true;
    status: number;
    data: T;
}

export type JsonResult<T> = JsonSuccessResult<T> | JsonErrorResult;

function readXsrfToken(): string {
    if (typeof document === 'undefined') {
        return '';
    }

    const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);

    return match ? decodeURIComponent(match[1]) : '';
}

export async function jsonRequest<T>(
    url: string,
    method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
    body?: unknown,
): Promise<JsonResult<T>> {
    const headers: Record<string, string> = {
        Accept: 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
    };

    const token = readXsrfToken();
    if (token) {
        headers['X-XSRF-TOKEN'] = token;
    }

    if (body !== undefined) {
        headers['Content-Type'] = 'application/json';
    }

    const init: RequestInit = {
        method,
        headers,
        credentials: 'same-origin',
    };

    if (method !== 'GET' && body !== undefined) {
        init.body = JSON.stringify(body);
    }

    try {
        const response = await fetch(url, init);

        const payload = (await response.json().catch(() => ({}))) as {
            message?: string;
            errors?: Record<string, string[]>;
        } & T;

        if (!response.ok) {
            return {
                ok: false,
                status: response.status,
                message:
                    payload.message ??
                    'Request failed. Please review your input and try again.',
                errors: payload.errors ?? {},
            };
        }

        return {
            ok: true,
            status: response.status,
            data: payload,
        };
    } catch {
        return {
            ok: false,
            status: 0,
            message:
                'Network error. Please check your connection and try again.',
            errors: {},
        };
    }
}
