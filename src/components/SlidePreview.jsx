import { useEffect, useRef, useState } from 'react'
import Slide from './Slide'

// Mostra o slide de 1920x1080 reduzido para caber na largura disponível.
export default function SlidePreview(props) {
  const ref = useRef(null)
  const [esc, setEsc] = useState(0.4)
  useEffect(() => {
    const el = ref.current
    const ro = new ResizeObserver(() => setEsc(el.clientWidth / 1920))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return (
    <div ref={ref} className="preview" style={{ height: 1080 * esc }}>
      <div style={{ transform: `scale(${esc})`, transformOrigin: 'top left', width: 1920, height: 1080 }}>
        <Slide {...props} />
      </div>
    </div>
  )
}
