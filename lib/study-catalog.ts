export const studyTopics = [
  {
    id: "foundations", title: "电场强度的含义", label: "场强定义", family: "F",
    objective: "用受力和电荷量求场强，判断它的方向。",
  },
  {
    id: "linear", title: "同一直线上的场强合成", label: "共线合成", family: "L",
    objective: "选定正方向，判断相加、相减或抵消。",
  },
  {
    id: "perpendicular", title: "相互垂直的场强合成", label: "正交合成", family: "P",
    objective: "用勾股定理求大小，再判断方向象限。",
  },
  { id:"functions",title:"函数与图像",label:"函数求值",family:"M",objective:"读图与代入，理解函数值。"},
  { id:"moles",title:"物质的量",label:"摩尔换算",family:"C",objective:"统一单位，计算物质的量。"},
] as const;

export type StudyTopic = typeof studyTopics[number];
export type StudyTopicId = StudyTopic["id"];

export function findStudyTopic(value: unknown): StudyTopic | undefined {
  return studyTopics.find(topic => topic.id === value);
}
