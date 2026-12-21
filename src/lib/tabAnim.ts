// タブの画面の「消えるときの動き（exiting）」「並びが変わるときの動き（layout）」は、その画面を開いているあいだだけ付ける。
//
// 隠れているタブで中身が変わると（例：ルールのタブで提案を承認 → ホームの返事待ちから行が消える）、
// 見えていない画面の上で exiting / layout の動きが走る。Reanimated はこのとき、戻ってきた画面が
// 操作を受けつけないまま残ることがある（「ルールに行ったあとホームに戻ると固まる」）。
// 隠れているあいだは動きなしで入れかえ、開いているときの見た目は今まで通りにする。
import { useIsFocused } from '@react-navigation/native';

export function useTabAnim() {
  const focused = useIsFocused();
  return {
    focused,
    exiting: <T>(a: T): T | undefined => (focused ? a : undefined),
    layout: <T>(a: T): T | undefined => (focused ? a : undefined),
  };
}
