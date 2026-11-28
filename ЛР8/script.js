document.addEventListener('DOMContentLoaded', async () => {
    const CART_KEY = 'lunchexpress_cart';
    const categories = ['soup', 'main', 'salad', 'drink', 'dessert'];

    const selectedDish = {
        soup: null,
        main: null,
        salad: null,
        drink: null,
        dessert: null
    };

    const activeFilters = {
        soup: null,
        main: null,
        salad: null,
        drink: null,
        dessert: null
    };

    const cartPanel = document.getElementById('cart-panel');
    const cartTotal = document.getElementById('cart-total');
    const checkoutLink = document.getElementById('checkout-link');
    const checkoutHint = document.getElementById('checkout-hint');

    function readCartIds() {
        try {
            const value = JSON.parse(localStorage.getItem(CART_KEY) || '[]');
            return Array.isArray(value)
                ? value.filter(id => typeof id === 'string')
                : [];
        } catch (error) {
            console.error('Не удалось прочитать корзину:', error);
            return [];
        }
    }

    function saveCart() {
        const ids = categories
            .map(category => selectedDish[category]?.keyword)
            .filter(Boolean);

        localStorage.setItem(CART_KEY, JSON.stringify(ids));
    }

    function restoreCart() {
        const ids = readCartIds();

        ids.forEach(id => {
            const dish = dishes.find(item => item.keyword === id);

            if (dish && categories.includes(dish.category)) {
                selectedDish[dish.category] = dish;
            }
        });
    }

    function hasValidCombo() {
        const soup = Boolean(selectedDish.soup);
        const main = Boolean(selectedDish.main);
        const salad = Boolean(selectedDish.salad);
        const drink = Boolean(selectedDish.drink);

        return drink && (
            (soup && main && salad) ||
            (soup && main) ||
            (soup && salad) ||
            (main && salad) ||
            main
        );
    }

    function getTotal() {
        return categories.reduce((sum, category) => {
            return sum + (selectedDish[category]?.price || 0);
        }, 0);
    }

    function updateCartPanel() {
        const hasAnySelection = categories.some(
            category => selectedDish[category]
        );

        if (!cartPanel) return;

        cartPanel.hidden = !hasAnySelection;

        if (!hasAnySelection) return;

        cartTotal.textContent = `${getTotal()} ₽`;

        const valid = hasValidCombo();

        checkoutLink.classList.toggle('is-disabled', !valid);
        checkoutLink.setAttribute('aria-disabled', String(!valid));
        checkoutLink.tabIndex = valid ? 0 : -1;

        checkoutHint.textContent = valid
            ? 'Состав заказа подходит под одно из доступных комбо.'
            : 'Чтобы перейти к оформлению, выберите подходящее комбо и напиток.';
    }

    function renderMenu() {
        const containers = {
            soup: document.getElementById('soup-grid'),
            main: document.getElementById('main-grid'),
            salad: document.getElementById('salad-grid'),
            drink: document.getElementById('drink-grid'),
            dessert: document.getElementById('dessert-grid')
        };

        categories.forEach(category => {
            const container = containers[category];

            if (!container) return;

            container.innerHTML = '';

            let categoryDishes = dishes.filter(
                dish => dish.category === category
            );

            if (activeFilters[category]) {
                categoryDishes = categoryDishes.filter(
                    dish => dish.kind === activeFilters[category]
                );
            }

            categoryDishes.sort(
                (a, b) => a.name.localeCompare(b.name, 'ru')
            );

            categoryDishes.forEach(dish => {
                const card = document.createElement('article');
                card.className = 'dish-card';
                card.dataset.dish = dish.keyword;

                const isSelected =
                    selectedDish[category]?.keyword === dish.keyword;

                if (isSelected) {
                    card.classList.add('selected');
                }

                card.innerHTML = `
                    <img src="${dish.image}" alt="${dish.name}" loading="lazy">
                    <p class="price">${dish.price} ₽</p>
                    <p class="name">${dish.name}</p>
                    <p class="weight">${dish.count}</p>
                    <button type="button" data-keyword="${dish.keyword}">
                        ${isSelected ? 'Выбрано' : 'Добавить'}
                    </button>
                `;

                container.appendChild(card);
            });
        });
    }

    function selectDish(keyword) {
        const dish = dishes.find(item => item.keyword === keyword);

        if (!dish) return;

        selectedDish[dish.category] = dish;

        saveCart();
        renderMenu();
        updateCartPanel();
    }

    document.querySelectorAll('.menu-section').forEach(section => {
        const category = section.dataset.category;

        section.querySelectorAll('.filter-btn').forEach(button => {
            button.addEventListener('click', () => {
                const kind = button.dataset.kind;

                if (activeFilters[category] === kind) {
                    activeFilters[category] = null;
                } else {
                    activeFilters[category] = kind;
                }

                section.querySelectorAll('.filter-btn').forEach(item => {
                    item.classList.toggle(
                        'active',
                        item.dataset.kind === activeFilters[category]
                    );
                });

                renderMenu();
            });
        });
    });

    document.querySelectorAll('.dishes-grid').forEach(container => {
        container.addEventListener('click', event => {
            const button = event.target.closest('button[data-keyword]');

            if (button) {
                selectDish(button.dataset.keyword);
            }
        });
    });

    if (checkoutLink) {
        checkoutLink.addEventListener('click', event => {
            if (!hasValidCombo()) {
                event.preventDefault();
            }
        });
    }

    try {
        await loadDishes();
        restoreCart();
        renderMenu();
        updateCartPanel();
    } catch (error) {
        document.querySelectorAll('.dishes-grid').forEach(container => {
            container.textContent =
                'Не удалось загрузить меню. Проверьте подключение к интернету и попробуйте обновить страницу.';
        });
    }
});