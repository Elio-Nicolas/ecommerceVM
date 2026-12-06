import { useEffect, useMemo, useState } from 'react'
import { formatPrice, type Product } from './products'
import { fetchCategories, fetchProducts } from './catalog-api'
import CheckoutPage from './CheckoutPage'
import PaymentReturnPage from './PaymentReturnPage'
import RegretPage from './RegretPage'
import RegretPolicyPage from './RegretPolicyPage'

type CartLine = { product: Product; quantity: number }

const CART_STORAGE_KEY = 'ecommercevm:cart:v1'
const WHATSAPP_URL = 'https://wa.me/5492657240170'

function getProductSlugFromPath() {
  const match = window.location.pathname.match(/^\/producto\/([^/]+)\/?$/)
  return match ? decodeURIComponent(match[1]) : null
}

function LocationMark() {
  return (
    <svg className="brand-mark" viewBox="0 0 40 48" role="img" aria-label="VM, Villa Mercedes">
      <path d="M20 2.5C10.2 2.5 2.5 10.2 2.5 20c0 12.2 17.5 25.3 17.5 25.3S37.5 32.2 37.5 20C37.5 10.2 29.8 2.5 20 2.5Z" fill="#E04B2F" />
      <circle cx="20" cy="19.5" r="11.5" fill="#fff" />
      <text x="20" y="23.2" textAnchor="middle" fill="#E04B2F" fontFamily="Manrope, sans-serif" fontSize="9.5" fontWeight="800" letterSpacing="-.4">VM</text>
    </svg>
  )
}

function SearchIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 5 5" /></svg>
}
function BagIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14l1 13H4L5 8Z" /><path d="M9 9V6a3 3 0 0 1 6 0v3" /></svg>
}
function ArrowIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
}

export default function App() {
  const [products, setProducts] = useState<Product[]>([])
  const [categories, setCategories] = useState<string[]>(['Todos'])
  const [catalogLoading, setCatalogLoading] = useState(true)
  const [catalogError, setCatalogError] = useState('')
  const [category, setCategory] = useState('Todos')
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState('featured')
  const [cart, setCart] = useState<CartLine[]>(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY)
      if (!saved) return []
      const parsed = JSON.parse(saved) as CartLine[]
      if (!Array.isArray(parsed)) return []
      return parsed.filter((line) =>
        line && line.product && typeof line.product.id === 'string' &&
        Number.isInteger(line.quantity) && line.quantity > 0 &&
        typeof line.product.price === 'number',
      )
    } catch {
      return []
    }
  })
  const [cartOpen, setCartOpen] = useState(false)
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [selected, setSelected] = useState<Product | null>(null)

  useEffect(() => {
    let active = true
    Promise.all([fetchProducts(), fetchCategories()])
      .then(([items, categoryNames]) => {
        if (!active) return
        setProducts(items)
        setCart((current) => current.flatMap((line) => {
          const latest = items.find((item) => item.id === line.product.id)
          if (!latest || latest.stock <= 0) return []
          return [{ product: latest, quantity: Math.min(line.quantity, latest.stock) }]
        }))
        setCategories(['Todos', ...categoryNames])
        const requestedSlug = getProductSlugFromPath()
        if (requestedSlug) {
          const requestedProduct = items.find((item) => item.slug === requestedSlug)
          if (requestedProduct) setSelected(requestedProduct)
        }
        setCatalogError('')
      })
      .catch(() => {
        if (active) setCatalogError('No pudimos cargar el catálogo. Verificá que la API esté funcionando.')
      })
      .finally(() => {
        if (active) setCatalogLoading(false)
      })
    return () => { active = false }
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart))
    } catch {
      // Si el almacenamiento del navegador está bloqueado, el carrito sigue funcionando en memoria.
    }
  }, [cart])

  useEffect(() => {
    const syncProductRoute = () => {
      const slug = getProductSlugFromPath()
      setSelected(slug ? products.find((item) => item.slug === slug) ?? null : null)
    }
    window.addEventListener('popstate', syncProductRoute)
    return () => window.removeEventListener('popstate', syncProductRoute)
  }, [products])

  const visibleProducts = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase('es')
    const result = products.filter((product) =>
      (category === 'Todos' || product.category === category) &&
      (!normalized || `${product.name} ${product.category} ${product.description}`.toLocaleLowerCase('es').includes(normalized)),
    )
    if (sort === 'price-asc') result.sort((a, b) => a.price - b.price)
    if (sort === 'price-desc') result.sort((a, b) => b.price - a.price)
    if (sort === 'name') result.sort((a, b) => a.name.localeCompare(b.name, 'es'))
    if (sort === 'featured') result.sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)))
    return result
  }, [products, category, query, sort])

  const cartCount = cart.reduce((total, line) => total + line.quantity, 0)
  const cartTotal = cart.reduce((total, line) => total + line.product.price * line.quantity, 0)

  function openProduct(product: Product) {
    window.history.pushState({}, '', `/producto/${encodeURIComponent(product.slug)}`)
    setSelected(product)
    window.scrollTo({ top: 0, behavior: 'auto' })
  }

  function closeProduct() {
    window.history.pushState({}, '', '/')
    setSelected(null)
  }

  function addToCart(product: Product) {
    if (product.stock <= 0) return
    setCart((current) => {
      const existing = current.find((line) => line.product.id === product.id)
      if (existing) {
        return current.map((line) => line.product.id === product.id
          ? { ...line, product, quantity: Math.min(line.quantity + 1, product.stock) }
          : line)
      }
      return [...current, { product, quantity: 1 }]
    })
    setCartOpen(true)
  }

  function changeQuantity(id: string, delta: number) {
    setCart((current) => current
      .map((line) => line.product.id === id
        ? { ...line, quantity: Math.max(0, Math.min(line.quantity + delta, line.product.stock)) }
        : line)
      .filter((line) => line.quantity > 0))
  }

  const paymentParams = new URLSearchParams(window.location.search)
  const paymentOutcome = paymentParams.get('payment')
  const paymentOrderId = paymentParams.get('order')
  const paymentProvider = paymentParams.get('provider') === 'gocuotas' ? 'gocuotas' : 'mercadopago'
  if (paymentOrderId && /^[0-9a-f-]{36}$/i.test(paymentOrderId) && ['success', 'failure', 'pending'].includes(paymentOutcome || '')) {
    return <PaymentReturnPage orderId={paymentOrderId} outcome={paymentOutcome as 'success' | 'failure' | 'pending'} provider={paymentProvider} />
  }

  if (window.location.pathname.replace(/\/$/, '') === '/arrepentimiento') return <RegretPage />
  if (window.location.pathname.replace(/\/$/, '') === '/derecho-de-arrepentimiento') return <RegretPolicyPage />

  return (
    <div className="site-shell">
      <div className="announcement">LIQUIDACIÓN NAVIDEÑA <span>·</span> 20% OFF EN TODOS LOS PRODUCTOS <span>·</span> SOLO DURANTE DICIEMBRE</div>
      <header className="header">
        <a className="brand" href="#" aria-label="Tu TiendaVM inicio">
          <LocationMark />
          <span className="brand-name">Tu Tienda<span>VM</span></span>
        </a>
        <form className="search-box" role="search" onSubmit={(event) => { event.preventDefault(); document.getElementById('catalogo')?.scrollIntoView({ behavior: 'smooth' }) }}>
          <SearchIcon />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="¿Qué estás buscando?" aria-label="Buscar productos" />
          <button className="search-submit" type="submit">Buscar</button>
        </form>
        <div className="header-actions">
          <button className="text-action" onClick={() => document.getElementById('catalogo')?.scrollIntoView({ behavior: 'smooth' })}>Explorar</button>
          <button className="cart-button" onClick={() => setCartOpen(true)} aria-label={`Abrir carrito, ${cartCount} productos`}>
            <BagIcon /><span>Mi carrito</span>{cartCount > 0 && <b>{cartCount}</b>}
          </button>
        </div>
      </header>

      <main>
        <section className="holiday-campaign" aria-label="Liquidación navideña de diciembre">
          <span className="holiday-kicker">ESPECIAL NAVIDAD 2026</span>
          <strong>Liquidamos diciembre</strong>
          <span className="holiday-discount">20% OFF</span>
          <p>En todos los productos · Hasta agotar stock</p>
          <a href="#catalogo">Ver ofertas <ArrowIcon /></a>
        </section>
        <section className="hero">
          <div className="hero-copy">
            <div className="eyebrow"><span className="eyebrow-line" /> LIQUIDACIÓN DE FIN DE AÑO</div>
            <h1>Esta Navidad,<br /><em>comprá mejor.</em></h1>
            <p>Renová tus gadgets y accesorios con un 20% de descuento en toda la tienda. Precios especiales por diciembre.</p>
            <a className="primary-button" href="#catalogo">Aprovechar el 20% OFF <ArrowIcon /></a>
            <div className="hero-note"><span className="note-dot" /> Promoción válida durante diciembre o hasta agotar stock</div>
          </div>
          <div className="hero-visual hero-video-visual">
            <video
              className="hero-video"
              autoPlay
              muted
              loop
              playsInline
              preload="metadata"
              poster="https://images.unsplash.com/photo-1550745165-9bc0b252726f?auto=format&fit=crop&w=1100&q=85"
              aria-label="Tecnología y gadgets en un espacio de trabajo moderno"
            >
              <source src="https://videos.pexels.com/video-files/7661516/7661516-hd_1920_1080_25fps.mp4" type="video/mp4" />
            </video>
            <div className="hero-video-shade" />
            <div className="floating-tag"><span>TECNOLOGÍA QUE</span><strong>TE ACOMPAÑA</strong></div>
            <div className="hero-index">TU <span>/</span> VM</div>
          </div>
          <div className="hero-side-label">CURATED TECH · ARGENTINA</div>
        </section>

        <section className="benefits" aria-label="Ventajas">
          <div><span className="benefit-icon">01</span><p><strong>Elegidos con criterio</strong><small>Productos útiles, sin vueltas</small></p></div>
          <div><span className="benefit-icon">02</span><p><strong>Comprá desde donde estés</strong><small>Opciones de entrega según tu zona</small></p></div>
          <div><span className="benefit-icon">03</span><p><strong>Atención cercana</strong><small>Te ayudamos a elegir</small></p></div>
        </section>

        <section className="category-showcase" aria-label="Explorar categorías">
          <div className="category-showcase-heading">
            <div><div className="eyebrow"><span className="eyebrow-line" /> EXPLORÁ A TU MANERA</div><h2>Encontrá tu próximo <em>favorito.</em></h2></div>
            <p>Una selección de productos reales de nuestra tienda, para descubrir algo nuevo.</p>
          </div>
          <div className="category-showcase-grid">
            {categories.filter((item) => item !== 'Todos').flatMap((name) => {
              const product = products.find((item) => item.category === name && item.image)
              return product ? [{ name, product }] : []
            }).slice(0, 4).map(({ name, product }, index) => (
                <button
                  className={`category-showcase-card category-showcase-card-${index + 1}`}
                  key={name}
                  onClick={() => { setCategory(name); document.getElementById('catalogo')?.scrollIntoView({ behavior: 'smooth' }) }}
                >
                  <img src={product.image} alt={product.name} loading="lazy" />
                  <span className="category-showcase-overlay" />
                  <span className="category-showcase-copy"><small>DESCUBRÍ</small><strong>{name}</strong><span>Ver productos <ArrowIcon /></span></span>
                </button>
            ))}
          </div>
        </section>

        <section className="catalog-section" id="catalogo">
          <div className="section-heading">
            <div><div className="eyebrow"><span className="eyebrow-line" /> LIQUIDACIÓN NAVIDEÑA</div><h2>Todo con <em>20% menos.</em></h2></div>
            <p>Precios especiales en todo el catálogo. Aprovechá ahora: las unidades son limitadas y no habrá reposición garantizada.</p>
          </div>
          <div className="catalog-toolbar">
            <div className="category-tabs" aria-label="Filtrar por categoría">
              {categories.map((item) => <button key={item} className={category === item ? 'category-tab active' : 'category-tab'} onClick={() => setCategory(item)}>{item}</button>)}
            </div>
            <label className="sort-control"><span>Ordenar:</span><select value={sort} onChange={(event) => setSort(event.target.value)}><option value="featured">Destacados</option><option value="price-asc">Menor precio</option><option value="price-desc">Mayor precio</option><option value="name">Nombre</option></select></label>
          </div>
          <div className="results-line"><span>{visibleProducts.length} productos</span><span>Precios en pesos argentinos · Stock actualizado</span></div>
          {catalogLoading ? <div className="empty-results"><strong>Cargando catálogo...</strong></div> : catalogError ? <div className="empty-results"><strong>No se pudo cargar el catálogo.</strong><span>{catalogError}</span></div> : visibleProducts.length ? (
            <div className="product-grid">
              {visibleProducts.map((product) => (
                <article className="product-card" key={product.id}>
                  <button className="product-image" onClick={() => openProduct(product)} aria-label={`Ver ${product.name}`}>
                    <img src={product.image} alt={product.name} loading="lazy" />
                    {product.stock <= 0 && <span className="product-stock-overlay">SIN STOCK</span>}
                    {product.badge && <span className="product-badge">{product.badge}</span>}
                    {product.stock > 0 && <span className="seasonal-product-badge">LIQUIDACIÓN · 20% OFF</span>}
                    <span className="quick-view">Vista rápida <ArrowIcon /></span>
                  </button>
                  <div className="product-info">
                    <span className="product-category">{product.category}</span>
                    <button className="product-name" onClick={() => openProduct(product)}>{product.name}</button>
                    <div className="price-row"><strong>{formatPrice(product.price)}</strong>{product.oldPrice && <del>{formatPrice(product.oldPrice)}</del>}</div>
                    <button className="add-button" onClick={() => addToCart(product)} disabled={product.stock <= 0}>{product.stock > 0 ? 'Agregar al carrito' : 'Sin stock'} <span>{product.stock > 0 ? '+' : '—'}</span></button>
                    <small className="product-stock">{product.stock > 0 ? `${product.stock} disponibles` : 'Agotado'}</small>
                  </div>
                </article>
              ))}
            </div>
          ) : <div className="empty-results"><strong>No encontramos productos.</strong><span>Probá con otra búsqueda o categoría.</span><button onClick={() => { setQuery(''); setCategory('Todos') }}>Ver todos los productos</button></div>}
        </section>

        <section className="closing-banner holiday-closing-banner">
          <div><span className="eyebrow">ÚLTIMAS UNIDADES · DICIEMBRE 2026</span><h2>Regalate tecnología<br /><em>al mejor precio.</em></h2></div>
          <a href="#catalogo" className="banner-link">Ver liquidación <ArrowIcon /></a>
          <span className="banner-decoration">TV</span>
        </section>
      </main>

      <footer className="footer">
        <div className="footer-trust">
          <div className="footer-trust-item"><span className="footer-trust-icon">✓</span><div><strong>Comprá con confianza</strong><small>Medios de pago disponibles al finalizar la compra</small></div></div>
          <div className="footer-trust-item"><span className="footer-trust-icon">⌖</span><div><strong>Estamos en Villa Mercedes</strong><small>Atención cercana y operación local</small></div></div>
          <div className="footer-trust-item"><span className="footer-trust-icon">↗</span><div><strong>Elegí cómo recibir tu pedido</strong><small>Retiro o entrega según tu zona</small></div></div>
        </div>
        <div className="footer-main">
          <div className="footer-about">
            <a className="brand footer-brand" href="/" aria-label="Tu TiendaVM inicio"><LocationMark /><span className="brand-name">Tu Tienda<span>VM</span></span></a>
            <p>Tecnología práctica, accesorios y gadgets elegidos para hacer más simple tu día. Una tienda online nacida en Villa Mercedes.</p>
            <span className="footer-location"><span className="footer-location-dot" /> Villa Mercedes · San Luis · Argentina</span>
          </div>
          <nav className="footer-column" aria-label="Explorar tienda">
            <h3>La tienda</h3>
            <a href="/#catalogo">Todos los productos</a>
            <a href="/#catalogo">Nuestra selección</a>
            <a href="/#catalogo">Explorar categorías</a>
          </nav>
          <nav className="footer-column" aria-label="Ayuda y atención">
            <h3>Ayuda</h3>
            <a href={WHATSAPP_URL} target="_blank" rel="noreferrer">Contactanos por WhatsApp</a>
            <a href="/derecho-de-arrepentimiento">Derecho de arrepentimiento</a>
            <a href="/arrepentimiento">Iniciar una solicitud</a>
          </nav>
          <div className="footer-column">
            <h3>Tu compra</h3>
            <span>Medios de pago habilitados en el checkout</span>
            <span>Opciones de retiro y entrega</span>
            <span>Costos informados antes de confirmar</span>
          </div>
        </div>
        <div className="footer-legal">
          <span>Defensa de las y los consumidores. Para reclamos, <a href="https://www.argentina.gob.ar/produccion/defensadelconsumidor/formulario" target="_blank" rel="noreferrer">ingresá acá</a>.</span>
          <a className="footer-regret-link" href="/arrepentimiento">Botón de arrepentimiento <ArrowIcon /></a>
        </div>
        <div className="footer-bottom">
          <span>© 2026 IORed Software. Todos los derechos reservados.</span>
          <span>Tu TiendaVM · Villa Mercedes, San Luis · Argentina</span>
        </div>
        <div className="floating-actions">
          <a className="whatsapp-floating-link" href={WHATSAPP_URL} target="_blank" rel="noreferrer" aria-label="Contactar a Tu TiendaVM por WhatsApp"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 11.7a8.5 8.5 0 0 1-12.6 7.4L3 20.5l1.4-4.7A8.5 8.5 0 1 1 20.5 11.7Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/><path d="M8.2 7.8c-.3.4-.6.8-.5 1.4.2 1.1 1.4 3 3.1 4.2 1.2.9 2.5 1.4 3.1 1.2.5-.2 1-.8 1.1-1.2l-1.8-.9-.8.9c-.9-.4-1.8-1.2-2.3-2.1l.7-.9-.9-1.8c-.5-.2-1.3-.2-1.7.2Z" fill="currentColor"/></svg></a>
        </div>
      </footer>

      {cartOpen && <div className="overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) setCartOpen(false) }}>
        <aside className="cart-panel">
          <div className="panel-heading"><div><span className="eyebrow">TU SELECCIÓN</span><h2>Mi carrito <span>({cartCount})</span></h2></div><button className="close-button" onClick={() => setCartOpen(false)} aria-label="Cerrar carrito">×</button></div>
          {cart.length ? <>
            <div className="cart-lines">{cart.map((line) => <div className="cart-line" key={line.product.id}>
              <img src={line.product.image} alt="" />
              <div className="cart-line-info"><strong>{line.product.name}</strong><span>{formatPrice(line.product.price)}</span><div className="quantity-control"><button onClick={() => changeQuantity(line.product.id, -1)} aria-label="Quitar una unidad">−</button><span>{line.quantity}</span><button onClick={() => changeQuantity(line.product.id, 1)} aria-label="Agregar una unidad">+</button></div></div>
              <button className="remove-line" onClick={() => setCart((current) => current.filter((item) => item.product.id !== line.product.id))}>Quitar</button>
            </div>)}</div>
            <div className="cart-summary"><div><span>Subtotal</span><strong>{formatPrice(cartTotal)}</strong></div><small>El costo de entrega se confirma según la modalidad disponible para tu zona.</small><button className="checkout-continue" onClick={() => { setCartOpen(false); setCheckoutOpen(true) }}>Continuar con el pedido <ArrowIcon /></button><p>Las opciones de entrega y pago se muestran al finalizar el pedido.</p></div>
          </> : <div className="empty-cart"><div className="empty-bag"><BagIcon /></div><strong>Tu carrito está esperando.</strong><span>Sumá productos que te interesen y aparecerán acá.</span><button className="primary-button" onClick={() => setCartOpen(false)}>Seguir explorando <ArrowIcon /></button></div>}
        </aside>
      </div>}

      {checkoutOpen && <CheckoutPage cart={cart} subtotal={cartTotal} onBack={() => { setCheckoutOpen(false); setCartOpen(true) }} onFinish={() => { setCheckoutOpen(false); setCartOpen(false) }} onOrderCreated={() => { setCart([]); void fetchProducts().then(setProducts).catch(() => undefined) }} />}

      {selected && <div className="product-page-overlay">
        <section className="product-page">
          <button className="product-back-link" onClick={closeProduct}>← Volver al catálogo</button>
          <div className="product-page-grid">
            <div className="product-page-image">{selected.image ? <img src={selected.image} alt={selected.name} /> : <div className="product-image-placeholder">Imagen no disponible</div>}</div>
            <div className="product-page-copy">
              <span className="product-category">{selected.category}</span>
              <h1>{selected.name}</h1>
              <div className="product-page-pricing">
                {selected.oldPrice && <del>{formatPrice(selected.oldPrice)}</del>}
                <strong className="product-page-price">{formatPrice(selected.price)}</strong>
                {selected.oldPrice && <span>20% OFF</span>}
              </div>
              <p>{selected.description}</p>
              <div className={selected.stock > 0 ? 'product-availability available' : 'product-availability unavailable'}>
                {selected.stock > 0 ? `Disponible · ${selected.stock} unidades en stock` : 'Producto sin stock'}
              </div>
              {selected.specs.length > 0 && <><h2>Características</h2><ul>{selected.specs.map((spec) => <li key={spec}>{spec}</li>)}</ul></>}
              <button className="primary-button product-page-add" disabled={selected.stock <= 0} onClick={() => addToCart(selected)}>{selected.stock > 0 ? 'Agregar al carrito' : 'Sin stock'} <ArrowIcon /></button>
              <small>Consultá las opciones de entrega y pago al finalizar tu compra.</small>
            </div>
          </div>
        </section>
      </div>}
    </div>
  )
}
