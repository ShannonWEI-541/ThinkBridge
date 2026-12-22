import { cards } from "../lib/questions.ts";

export const terms = { conditions:"适用条件", formula:"核心公式", judgment:"判断方法", pitfalls:"易错点" } as const;

export default function Cards() {
  return <div className="cards">{cards.map((card) => <article className="panel" key={card.title}>
    <h3>{card.title}</h3>
    <dl>{Object.entries(terms).map(([key, label]) => <div key={key}>
      <dt>{label}</dt><dd>{card[key as keyof typeof terms]}</dd>
    </div>)}</dl>
  </article>)}</div>;
}
