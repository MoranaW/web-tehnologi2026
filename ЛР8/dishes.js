
let dishes = [];

async function loadDishes() {
    const apiUrl = 'https://api.github.com/repos/MoranaW/web-tehnologi2026/contents/%D0%9B%D0%A07/dishes.json?ref=main';

    try {
        const response = await fetch(apiUrl, {
            method: 'GET',
            headers: {
                'Accept': 'application/vnd.github+json'
            }
        });

        if (!response.ok) {
            throw new Error(`GitHub API вернул ошибку ${response.status}`);
        }

        const fileData = await response.json();

        if (!fileData.content || fileData.encoding !== 'base64') {
            throw new Error('GitHub API не вернул содержимое JSON-файла в Base64');
        }

        const binary = atob(fileData.content.replace(/\s/g, ''));
        const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
        const jsonText = new TextDecoder('utf-8').decode(bytes);
        const parsedDishes = JSON.parse(jsonText);

        if (!Array.isArray(parsedDishes)) {
            throw new Error('Файл dishes.json должен содержать массив блюд');
        }

        dishes = parsedDishes;
        return dishes;
    } catch (error) {
        console.error('Не удалось загрузить меню:', error);
        throw error;
    }
}