// 화면에 그대로 보여 줄 수 있는 오류. message는 해요체 한국어로 써요.
export class HttpError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const notFound = (what = '찾는 내용') => new HttpError(404, 'not_found', `${what}을(를) 찾지 못했어요.`);
export const forbidden = (msg = '권한이 없어요.') => new HttpError(403, 'forbidden', msg);
export const badRequest = (msg: string, code = 'bad_request') => new HttpError(400, code, msg);
export const conflict = (msg: string, code = 'conflict') => new HttpError(409, code, msg);
