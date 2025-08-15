export function dragStart(event, image) {
    const tempCanvas = document.getElementById('dragCanvas');
    tempCanvas.width = image.width;
    tempCanvas.height = image.height;
    const tempCtx = tempCanvas.getContext('2d');

    tempCtx.drawImage(image, 0, 0);

    const offsetX = event.offsetX;
    const offsetY = event.offsetY;
    event.dataTransfer.setDragImage(tempCanvas, offsetX, offsetY);
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData('application/json', JSON.stringify({ offsetX, offsetY }))
}

export function drop(event) {
    const data = JSON.parse(event.dataTransfer.getData('application/json'));
    const rect = event.target.getBoundingClientRect();
    const x = event.clientX - rect.left - (data && data.offsetX || 0);
    const y = event.clientY - rect.top  - (data && data.offsetY || 0);;
    return { x, y };
}

