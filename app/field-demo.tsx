import { useState } from "react";

const firstField = 6;
const secondField = 2;
const fullScale = firstField + secondField;

export default function FieldDemo() {
  const [sameDirection, setSameDirection] = useState(false);
  const signedSecond = sameDirection ? secondField : -secondField;
  const sum = firstField + signedSecond;
  const readings = [
    { label: "E₁", value: firstField, tone: "first" },
    { label: "E₂", value: signedSecond, tone: "second" },
    { label: "合场强", value: sum, tone: "sum" },
  ];

  return <figure className="tb-field-demo" aria-labelledby="tb-field-title">
    <figcaption className="tb-field-header">
      <h2 id="tb-field-title">场强合成演示</h2>
      <div className="tb-field-modes" role="group" aria-label="两个分场强的方向">
        <button type="button" aria-pressed={!sameDirection} onClick={() => setSameDirection(false)}>反向</button>
        <button type="button" aria-pressed={sameDirection} onClick={() => setSameDirection(true)}>同向</button>
      </div>
    </figcaption>
    <div className="tb-field-chart" aria-hidden="true">
      {readings.map(({ label, value, tone }) => <div className="tb-field-row" data-tone={tone} key={label}>
        <span className="tb-field-label">{label}</span>
        <div className="tb-field-track">
          <span className="tb-field-origin"/>
          <span className="tb-field-arrow" data-reversed={value < 0 || undefined}
            style={{ width: `${Math.abs(value) * 64 / fullScale}%` }}/>
        </div>
        <span className="tb-field-reading">{value < 0 ? "−" : "+"}{Math.abs(value)}</span>
      </div>)}
    </div>
    <div className="tb-field-result" role="status" aria-atomic="true">
      <span>向东为正</span>
      <p className="tb-field-equation">
        {firstField} {sameDirection ? "+" : "−"} {secondField} = <strong key={sum}>{sum}</strong> N/C
      </p>
    </div>
  </figure>;
}
