// 부모에 className="stagger"를 주고, 자식에 style={nth(0)}, style={nth(1)}… 을 주면 차례로 떠올라요.
import type { CSSProperties } from 'react';

export const nth = (i: number) => ({ '--i': i }) as CSSProperties;
