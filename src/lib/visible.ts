// その画面がいま見えているか。くり返しの動き（豚のゆらゆら・光・点滅）を、見えていないあいだ止めるのに使う。
//
// タブの画面は、ほかのタブや上に重ねた画面に隠れても消えずに残る。くり返しの動きを止めないと、
// 見えていないのに描き直しが続き、電池が減る・端末が熱くなる。
// 画面の外（お祝いの重ね表示など）で使ったときは、いつも「見えている」とする。
import { NavigationContext } from '@react-navigation/native';
import { useContext, useEffect, useState } from 'react';

export function useScreenVisible(): boolean {
  const nav = useContext(NavigationContext);
  const [visible, setVisible] = useState(() => nav?.isFocused() ?? true);
  useEffect(() => {
    if (!nav) return;
    setVisible(nav.isFocused());
    const offFocus = nav.addListener('focus', () => setVisible(true));
    const offBlur = nav.addListener('blur', () => setVisible(false));
    return () => {
      offFocus();
      offBlur();
    };
  }, [nav]);
  return visible;
}
