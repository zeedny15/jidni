import { useEffect, useState } from 'react';
export function useLebar() { const [l, a] = useState(innerWidth); useEffect(() => { const f = () => a(innerWidth); addEventListener('resize', f); return () => removeEventListener('resize', f); }, []); return l; }
