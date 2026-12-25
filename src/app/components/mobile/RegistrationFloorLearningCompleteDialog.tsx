import MobileDialog from "tdesign-mobile-react/es/dialog/Dialog";
import type { MobileLang } from "./MobileShell";

const copy = {
  cn: {
    title: "楼层自动学习完成",
    content: "电梯已经完成楼层自学习，楼层间距数值已更新。",
    confirm: "我知道了",
  },
  en: {
    title: "Floor learning complete",
    content: "The elevator has completed floor learning and updated the floor spacing values.",
    confirm: "Got it",
  },
} as const;

/** 已注册设备再次进入数据页时告知楼层自学习结果，仅确认后关闭。 */
export function RegistrationFloorLearningCompleteDialog({ language, visible, onConfirm }: {
  language: MobileLang;
  visible: boolean;
  onConfirm: () => void;
}) {
  const t = copy[language];
  return (
    <MobileDialog
      className="km-mobile-registration-dialog"
      visible={visible}
      title={t.title}
      content={t.content}
      confirmBtn={t.confirm}
      closeOnOverlayClick={false}
      onConfirm={onConfirm}
      onClose={onConfirm}
    />
  );
}
