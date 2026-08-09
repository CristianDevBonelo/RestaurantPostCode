import type { MenuItem, Table, Order } from './types';

export const MENU_ITEMS: MenuItem[] = [
  // PASTA
  {
    id: 'p1', name: 'Pollo Piccata', category: 'pasta',
    description: 'Dos pechugas de pollo salteadas en salsa de mantequilla, limón y vino blanco con alcaparras...',
    price: 12550, originalPrice: 14500, popular: true,
    image: 'https://images.unsplash.com/photo-1621996346565-e3dbc646d9a9?w=220&h=150&fit=crop&auto=format',
  },
  {
    id: 'p2', name: 'Pollo a la Parmigiana', category: 'pasta',
    description: 'Dos pechugas de pollo apanadas y crujientes, cubiertas con salsa de tomate y mozzarella...',
    price: 9200,
    image: 'https://images.unsplash.com/photo-1598514983318-2f64f8f4796c?w=220&h=150&fit=crop&auto=format',
  },
  {
    id: 'p3', name: 'Penne Cajún con Pollo', category: 'pasta',
    description: 'Pechuga de pollo en cubos y especiada, salteada con pimentones y cebolla roja',
    price: 12350,
    image: 'https://images.unsplash.com/photo-1555949258-eb67b1ef0ceb?w=220&h=150&fit=crop&auto=format',
  },
  {
    id: 'p4', name: 'Camarones a la Parmigiana', category: 'pasta', popular: true,
    description: 'Diez camarones tigre apanados y crujientes, cubiertos con salsa de tomate y mozzarella',
    price: 14400,
    image: 'https://images.unsplash.com/photo-1565557623262-b51c2513a641?w=220&h=150&fit=crop&auto=format',
  },
  {
    id: 'p5', name: 'Camarones Piccata', category: 'pasta',
    description: 'Diez camarones tigre salteados en salsa de mantequilla, limón y vino blanco con alcaparras...',
    price: 11550,
    image: 'https://images.unsplash.com/photo-1615361200141-f45040f367be?w=220&h=150&fit=crop&auto=format',
  },
  {
    id: 'p6', name: 'Berenjena a la Parmigiana', category: 'pasta',
    description: 'Berenjena horneada en capas con salsa de tomate, mozzarella y queso Romano...',
    price: 12310,
    image: 'https://images.unsplash.com/photo-1572453800999-e8d2d1589b7c?w=220&h=150&fit=crop&auto=format',
  },
  {
    id: 'p7', name: 'Pappardelle a la Boloñesa', category: 'pasta',
    description: 'Pasta de cinta ancha mezclada con ragú de carne cocido a fuego lento con vino tinto y hierbas',
    price: 13900,
    image: 'https://images.unsplash.com/photo-1544982503-9f984c14501a?w=220&h=150&fit=crop&auto=format',
  },
  {
    id: 'p8', name: 'Carbonara Clásica', category: 'pasta',
    description: 'Espaguetis con guanciale, yema de huevo, Pecorino Romano y pimienta negra',
    price: 11800,
    image: 'https://images.unsplash.com/photo-1612874742237-6526221588e3?w=220&h=150&fit=crop&auto=format',
  },

  // PIZZA
  {
    id: 'pz1', name: 'Pizza Vegetariana', category: 'pizza',
    description: 'Champiñones, pimentones, cebolla y aceitunas negras. (V) Pídela sin queso si lo deseas.',
    price: 11500,
    image: 'https://images.unsplash.com/photo-1595854341625-f33ee10dbf94?w=220&h=150&fit=crop&auto=format',
  },
  {
    id: 'pz2', name: 'Pizza BBQ de Pollo', category: 'pizza', popular: true,
    description: 'Salsa BBQ, cilantro, cebolla roja, cheddar, pollo y tomate',
    price: 13500,
    image: 'https://images.unsplash.com/photo-1604382354936-07c5d9983bd3?w=220&h=150&fit=crop&auto=format',
  },
  {
    id: 'pz3', name: 'Margarita Clásica', category: 'pizza',
    description: 'Tomate San Marzano, mozzarella di bufala fresca, albahaca y aceite de oliva extra virgen',
    price: 10800,
    image: 'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?w=220&h=150&fit=crop&auto=format',
  },
  {
    id: 'pz4', name: 'Pepperoni Americano', category: 'pizza',
    description: 'Doble pepperoni, salsa de tomate, mezcla de mozzarella y orégano',
    price: 14200, originalPrice: 16000,
    image: 'https://images.unsplash.com/photo-1628840042765-356cda07504e?w=220&h=150&fit=crop&auto=format',
  },

  // SUSHI
  {
    id: 's1', name: 'Rollo de Salmón (8 pzs)', category: 'sushi', popular: true,
    description: 'Salmón atlántico fresco, pepino y aguacate, enrollado por fuera con semillas de ajonjolí',
    price: 15800,
    image: 'https://images.unsplash.com/photo-1617196034183-421b4040ed20?w=220&h=150&fit=crop&auto=format',
  },
  {
    id: 's2', name: 'Sashimi de Atún (6 pzs)', category: 'sushi',
    description: 'Atún aleta azul premium cortado al momento, servido con jengibre y wasabi',
    price: 18500,
    image: 'https://images.unsplash.com/photo-1534482421-64566f976cfa?w=220&h=150&fit=crop&auto=format',
  },
  {
    id: 's3', name: 'Dragon Roll (8 pzs)', category: 'sushi',
    description: 'Tempura de camarón por dentro, aguacate encima y toque de salsa de anguila',
    price: 16900,
    image: 'https://images.unsplash.com/photo-1617196034254-9c9d8d0431b1?w=220&h=150&fit=crop&auto=format',
  },
  {
    id: 's4', name: 'Rainbow Roll (8 pzs)', category: 'sushi',
    description: 'Base de rollo california cubierta con atún, salmón, hamachi y aguacate',
    price: 19200,
    image: 'https://images.unsplash.com/photo-1617196034085-4bbf88958987?w=220&h=150&fit=crop&auto=format',
  },

  // SALAD
  {
    id: 'sl1', name: 'César Clásica', category: 'salad',
    description: 'Cogollos de romana, aderezo César de la casa, crotones y lascas de Parmigiano',
    price: 9800,
    image: 'https://images.unsplash.com/photo-1546793665-c74683f339c1?w=220&h=150&fit=crop&auto=format',
  },
  {
    id: 'sl2', name: 'Ensalada Griega', category: 'salad',
    description: 'Tomate, pepino, aceitunas Kalamata, cebolla roja, feta, orégano y aceite de oliva',
    price: 10500,
    image: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=220&h=150&fit=crop&auto=format',
  },
  {
    id: 'sl3', name: 'Burrata y Rúgula', category: 'salad', popular: true,
    description: 'Burrata cremosa, rúgula fresca, tomates cherry, glaseado balsámico y piñones',
    price: 12900,
    image: 'https://images.unsplash.com/photo-1551248429-40975aa4de74?w=220&h=150&fit=crop&auto=format',
  },

  // DESSERTS
  {
    id: 'd1', name: 'Tiramisú', category: 'desserts', popular: true,
    description: 'Postre italiano clásico con bizcochos al café, crema de mascarpone y cacao',
    price: 7500,
    image: 'https://images.unsplash.com/photo-1571877227200-a0d98ea607e9?w=220&h=150&fit=crop&auto=format',
  },
  {
    id: 'd2', name: 'Panna Cotta', category: 'desserts',
    description: 'Panna cotta de vainilla con compota de frutos rojos frescos y menta',
    price: 6900,
    image: 'https://images.unsplash.com/photo-1488477181946-6428a0291777?w=220&h=150&fit=crop&auto=format',
  },
  {
    id: 'd3', name: 'Volcán de Chocolate', category: 'desserts',
    description: 'Bizcocho tibio de chocolate con centro líquido, helado de vainilla y azúcar pulverizada',
    price: 8200,
    image: 'https://images.unsplash.com/photo-1624353365286-3f8d62daad51?w=220&h=150&fit=crop&auto=format',
  },

  // DRINKS
  {
    id: 'dr1', name: 'San Pellegrino 500 ml', category: 'drinks',
    description: 'Agua mineral natural con gas proveniente de los Alpes italianos',
    price: 3500,
    image: 'https://images.unsplash.com/photo-1544145945-f90425340c7e?w=220&h=150&fit=crop&auto=format',
  },
  {
    id: 'dr2', name: 'Vino Tinto de la Casa', category: 'drinks',
    description: 'Chianti Classico DOC de Toscana, cuerpo medio con notas a cereza y hierbas',
    price: 6800,
    image: 'https://images.unsplash.com/photo-1510812431401-41d2bd2722f3?w=220&h=150&fit=crop&auto=format',
  },
  {
    id: 'dr3', name: 'Negroni Sbagliato', category: 'drinks', popular: true,
    description: 'Campari, Martini Rosso, Prosecco y piel de naranja, mezclado suavemente',
    price: 9500,
    image: 'https://images.unsplash.com/photo-1551751299-1b51cab2694c?w=220&h=150&fit=crop&auto=format',
  },
  {
    id: 'dr4', name: 'Espresso Doppio', category: 'drinks',
    description: 'Doble espresso de nuestra mezcla de la casa, extraído al momento',
    price: 3200,
    image: 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?w=220&h=150&fit=crop&auto=format',
  },
];

export const TABLES: Table[] = [
  { id: 't1',  number: 1,  name: 'Mesa 01', locationType: 'mesa', sortOrder: 0, seats: 2, status: 'occupied',  waiter: 'Albert F.', orderId: 'o123' },
  { id: 't2',  number: 2,  name: 'Mesa 02', locationType: 'mesa', sortOrder: 1, seats: 4, status: 'available' },
  { id: 't3',  number: 3,  name: 'Mesa 03', locationType: 'mesa', sortOrder: 2, seats: 4, status: 'reserved',  reservedFor: 'Martínez', reservedAt: '19:30' },
  { id: 't4',  number: 4,  name: 'Mesa 04', locationType: 'mesa', sortOrder: 3, seats: 6, status: 'occupied',  waiter: 'Sofia R.', orderId: 'o124' },
  { id: 't5',  number: 5,  name: 'Salón 05', locationType: 'salon', sortOrder: 4, seats: 2, status: 'cleaning' },
  { id: 't6',  number: 6,  name: 'Salón 06', locationType: 'salon', sortOrder: 5, seats: 4, status: 'available' },
  { id: 't7',  number: 7,  name: 'Salón 07', locationType: 'salon', sortOrder: 6, seats: 8, status: 'occupied',  waiter: 'Marco T.', orderId: 'o125' },
  { id: 't8',  number: 8,  name: 'Terraza 08', locationType: 'terraza', sortOrder: 7, seats: 4, status: 'reserved',  reservedFor: 'Johnson', reservedAt: '20:00' },
  { id: 't9',  number: 9,  name: 'Terraza 09', locationType: 'terraza', sortOrder: 8, seats: 2, status: 'available' },
  { id: 't10', number: 10, name: 'Terraza 10', locationType: 'terraza', sortOrder: 9, seats: 6, status: 'occupied',  waiter: 'Albert F.', orderId: 'o126' },
  { id: 't11', number: 11, name: 'Barra 11', locationType: 'barra', sortOrder: 10, seats: 4, status: 'available' },
  { id: 't12', number: 12, name: 'Barra 12', locationType: 'barra', sortOrder: 11, seats: 4, status: 'cleaning' },
  { id: 'b1',  number: 13, name: 'Barra 13', locationType: 'barra', sortOrder: 12, seats: 8, status: 'occupied',  waiter: 'Sofia R.', orderId: 'o127' },
  { id: 'b2',  number: 14, name: 'Barra 14', locationType: 'barra', sortOrder: 13, seats: 10, status: 'available' },
  { id: 'b3',  number: 15, name: 'Barra 15', locationType: 'barra', sortOrder: 14, seats: 6, status: 'reserved',  reservedFor: 'Thompson', reservedAt: '20:30' },
];

export const SAMPLE_ORDERS: Order[] = [
  {
    id: 'o123', number: 123,
    tableId: 't1', tableNumber: 1,
    waiter: 'Albert F.',
    items: [
      { item: MENU_ITEMS[0], quantity: 1 },
      { item: MENU_ITEMS[1], quantity: 1 },
      { item: MENU_ITEMS[2], quantity: 1 },
      { item: MENU_ITEMS[3], quantity: 1 },
    ],
    status: 'preparing',
    guests: 4, flatFee: 5000, vatRate: 0, servingFeeRate: 0.10,
    createdAt: new Date(Date.now() - 22 * 60000),
    tab: 'current',
  },
  {
    id: 'o124', number: 124,
    tableId: 't4', tableNumber: 4,
    waiter: 'Sofia R.',
    items: [
      { item: MENU_ITEMS[8], quantity: 2 },
      { item: MENU_ITEMS[12], quantity: 2 },
      { item: MENU_ITEMS[22], quantity: 2 },
    ],
    status: 'pending',
    guests: 2, flatFee: 5000, vatRate: 0, servingFeeRate: 0.10,
    createdAt: new Date(Date.now() - 8 * 60000),
    tab: 'current',
  },
  {
    id: 'o125', number: 125,
    tableId: 't7', tableNumber: 7,
    waiter: 'Marco T.',
    items: [
      { item: MENU_ITEMS[13], quantity: 3 },
      { item: MENU_ITEMS[19], quantity: 2 },
    ],
    status: 'ready',
    guests: 5, flatFee: 5000, vatRate: 0, servingFeeRate: 0.10,
    createdAt: new Date(Date.now() - 35 * 60000),
    tab: 'current',
  },
  {
    id: 'o126', number: 126,
    tableId: 't10', tableNumber: 10,
    waiter: 'Albert F.',
    items: [
      { item: MENU_ITEMS[4], quantity: 2 },
      { item: MENU_ITEMS[7], quantity: 1 },
      { item: MENU_ITEMS[21], quantity: 1 },
    ],
    status: 'served',
    guests: 3, flatFee: 5000, vatRate: 0, servingFeeRate: 0.10,
    createdAt: new Date(Date.now() - 60 * 60000),
    tab: 'current',
  },
];

export const MENU_TABS = ['Menú 01', 'Menú 02', 'Menú 03', 'Menú 04', 'Menú 05', 'Menú 06'];

export const CATEGORIES = [
  { id: 'pasta',    label: 'Pastas',   emoji: '🍝' },
  { id: 'pizza',    label: 'Pizzas',   emoji: '🍕' },
  { id: 'sushi',    label: 'Sushi',    emoji: '🍣' },
  { id: 'salad',    label: 'Ensaladas', emoji: '🥗' },
  { id: 'desserts', label: 'Postres',  emoji: '🍮' },
  { id: 'drinks',   label: 'Bebidas',  emoji: '🥂' },
] as const;

export const calcOrderTotals = (order: { items: { item: MenuItem; quantity: number }[]; flatFee: number; vatRate: number; servingFeeRate: number; guests: number }) => {
  const subtotal = order.items.reduce((s, i) => s + i.item.price * i.quantity, 0);
  const vat = subtotal * order.vatRate;
  const serving = subtotal * order.servingFeeRate;
  const flatTotal = order.flatFee * order.guests;
  const total = subtotal + vat + serving + flatTotal;
  return { subtotal, vat, serving, flatTotal, total };
};
