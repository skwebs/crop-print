"use strict";

/**
 * Crop & Print - Main Application Logic
 * Refactored for better maintainability and performance.
 */

const App = {
    // --- Configuration & State ---
    state: {
        isImageLoaded: false,
        imageUrl: null,
        originalMimeType: 'image/png',
        cropper: null,
        croppedCanvas: null,
        outputCanvasBlob: null,
        
        // Target dimensions for a single cropped image
        targetWidth: 360,
        targetHeight: 450,
        
        // Grid configuration
        numRows: 1,
        numCols: 6,
        backgroundColor: "#008080",
        isLandscape: false,
        paperSizeKey: 'A4',
        gap: 40,
        
        // Constants
        photoResolution: 300,
        screenResolution: 96,
        paperSizes: {
            A4: { width: 2480, height: 3505 },
            _4x6: { width: 1200, height: 1800 },
            _5x7: { width: 1500, height: 2100 },
        }
    },

    // --- DOM Elements ---
    el: {},

    init() {
        this.cacheElements();
        this.bindEvents();
        this.initDefaults();
    },

    cacheElements() {
        const _ = (s) => document.querySelector(s);
        this.el = {
            imageInput: _("#imageInput"),
            imageForCrop: _("#imageForCrop"),
            cropButton: _("#cropButton"),
            reCropButton: _("#reCropButton"),
            resetAllButton: _("#resetAllButton"),
            resetRotateButton: _("#resetRotateButton"),
            downloadButton: _("#downloadImageButton"),
            
            cropImageWrapper: _("#cropImageWrapper"),
            cropGroup: _("#cropGroup"),
            canvasToolGroup: _("#canvasToolGroup"),
            
            rotateSlider: _("#imageRotateSlider"),
            rowsSelect: _("#rowsSelect"),
            colsSelect: _("#colsSelect"),
            paperSelect: _("#paperSelect"),
            bgColorInput: _("#backgroundColorInput"),
            isLandscapeCheckbox: _("#isLandscape"),
            
            outputCanvas: _("#outputCanvas"),
        };
        this.ctx = this.el.outputCanvas.getContext("2d");
    },

    bindEvents() {
        // Image Loading
        this.el.imageInput.addEventListener("change", (e) => this.handleImageUpload(e));

        // Cropping Actions
        this.el.cropButton.addEventListener("click", () => this.cropImage());
        this.el.reCropButton.addEventListener("click", () => this.toggleView(true));
        
        // Transformations
        this.el.rotateSlider.addEventListener("input", (e) => this.handleRotate(e.target.value));
        this.el.resetRotateButton.addEventListener("click", () => this.resetRotate());
        this.el.resetAllButton.addEventListener("click", () => this.resetAll());
        
        _("#flipHorizontallyButton").addEventListener("click", () => this.flip('x'));
        _("#flipVerticallyButton").addEventListener("click", () => this.flip('y'));

        // Grid Controls
        this.el.rowsSelect.addEventListener("change", (e) => {
            this.state.numRows = parseInt(e.target.value, 10);
            this.renderGrid();
        });
        this.el.colsSelect.addEventListener("change", (e) => {
            this.state.numCols = parseInt(e.target.value, 10);
            this.renderGrid();
        });
        this.el.paperSelect.addEventListener("change", (e) => this.handlePaperSizeChange(e.target.value));
        this.el.bgColorInput.addEventListener("input", (e) => {
            this.state.backgroundColor = e.target.value;
            this.renderGrid();
        });
        this.el.isLandscapeCheckbox.addEventListener("change", (e) => {
            this.state.isLandscape = e.target.checked;
            this.updateCanvasOrientation();
        });

        // Export
        this.el.downloadButton.addEventListener("click", () => this.downloadResult());
    },

    initDefaults() {
        this.state.numRows = parseInt(this.el.rowsSelect.value, 10) || 1;
        this.state.numCols = parseInt(this.el.colsSelect.value, 10) || 6;
        this.state.backgroundColor = this.el.bgColorInput.value;
        this.updateCanvasOrientation();
    },

    // --- Core Logic ---

    handleImageUpload(event) {
        const file = event.target.files[0];
        if (!file || !file.type.startsWith('image/')) return;

        if (this.state.imageUrl) {
            URL.revokeObjectURL(this.state.imageUrl);
        }

        this.state.originalMimeType = file.type;
        this.state.imageUrl = URL.createObjectURL(file);
        
        this.el.imageForCrop.onload = () => {
            this.state.isImageLoaded = true;
            this.initCropper();
            this.toggleView(true);
        };
        this.el.imageForCrop.src = this.state.imageUrl;
    },

    initCropper() {
        if (this.state.cropper) {
            this.state.cropper.destroy();
        }

        this.state.cropper = new Cropper(this.el.imageForCrop, {
            viewMode: 3,
            dragMode: "move",
            aspectRatio: 4 / 5,
            autoCropArea: 1,
            restore: false,
            modal: false,
            highlight: false,
            cropBoxMovable: false,
            cropBoxResizable: false,
            toggleDragModeOnDblclick: false,
            ready: () => {
                this.el.cropImageWrapper.style.visibility = "visible";
            },
            crop: (event) => {
                this.el.resetRotateButton.disabled = event.detail.rotate === 0;
            },
        });
    },

    cropImage() {
        if (!this.state.cropper) return;

        this.state.croppedCanvas = this.state.cropper.getCroppedCanvas({
            width: this.state.targetWidth,
            height: this.state.targetHeight,
        });

        if (this.state.croppedCanvas) {
            this.toggleView(false);
            this.renderGrid();
        }
    },

    renderGrid() {
        if (!this.state.isImageLoaded || !this.state.croppedCanvas) return;

        const { width, height } = this.el.outputCanvas;
        const { numRows, numCols, targetWidth, targetHeight, gap, backgroundColor } = this.state;
        const margin = gap / 2;

        // Clear and fill background
        this.ctx.fillStyle = "white";
        this.ctx.fillRect(0, 0, width, height);

        for (let row = 0; row < numRows; row++) {
            for (let col = 0; col < numCols; col++) {
                const x = col * (targetWidth + gap) + margin;
                const y = row * (targetHeight + gap) + margin;

                // Safety check to not draw outside canvas
                if (x + targetWidth > width || y + targetHeight > height) continue;

                // Background color for the image slot (acting as border/background)
                this.ctx.fillStyle = backgroundColor;
                this.ctx.fillRect(x, y, targetWidth, targetHeight);

                // Draw the cropped image
                this.ctx.drawImage(this.state.croppedCanvas, x, y, targetWidth, targetHeight);

                // Stroke border
                this.ctx.strokeStyle = "black";
                this.ctx.lineWidth = 5;
                this.ctx.strokeRect(x, y, targetWidth, targetHeight);
            }
        }

        // Prepare blob for download
        this.el.outputCanvas.toBlob((blob) => {
            this.state.outputCanvasBlob = blob;
        }, this.state.originalMimeType);
    },

    // --- UI State Helpers ---

    toggleView(isCropping) {
        const display = (el, show) => el.style.display = show ? "block" : "none";
        
        display(this.el.cropImageWrapper, isCropping);
        display(this.el.cropGroup, isCropping);
        display(this.el.outputCanvas, !isCropping);
        display(this.el.canvasToolGroup, !isCropping);
    },

    updateCanvasOrientation() {
        const paper = this.state.paperSizes[this.state.paperSizeKey];
        const isLandscape = this.state.isLandscape;
        const scaleFactor = this.state.photoResolution / this.state.screenResolution;

        const width = isLandscape ? paper.height : paper.width;
        const height = isLandscape ? paper.width : paper.height;

        this.el.outputCanvas.width = width;
        this.el.outputCanvas.height = height;
        this.el.outputCanvas.style.maxWidth = `${width / scaleFactor}px`;

        // Update UI feedback for orientation
        const label = this.el.isLandscapeCheckbox.parentElement;
        label.style.color = isLandscape ? "white" : "black";
        label.style.backgroundColor = isLandscape ? "darkgreen" : "#eee";

        if (this.state.croppedCanvas) this.renderGrid();
    },

    // --- Actions ---

    handleRotate(value) {
        if (this.state.cropper) {
            this.state.cropper.rotateTo(value);
        }
    },

    resetRotate() {
        if (this.state.cropper) {
            this.state.cropper.rotateTo(0);
            this.el.rotateSlider.value = 0;
            this.el.resetRotateButton.disabled = true;
        }
    },

    resetAll() {
        if (this.state.cropper) {
            this.state.cropper.reset();
            this.el.rotateSlider.value = 0;
            this.el.resetRotateButton.disabled = true;
        }
    },

    flip(direction) {
        if (!this.state.cropper) return;
        const data = this.state.cropper.getData();
        if (direction === 'x') {
            this.state.cropper.scaleX(data.scaleX === 1 ? -1 : 1);
        } else {
            this.state.cropper.scaleY(data.scaleY === 1 ? -1 : 1);
        }
    },

    handlePaperSizeChange(key) {
        this.state.paperSizeKey = key;
        this.updateCanvasOrientation();
    },

    downloadResult() {
        if (!this.state.outputCanvasBlob) return;
        
        const timestamp = Date.now();
        const ext = this.state.originalMimeType.split('/')[1] || 'png';
        const fileName = `PhotoGrid_${timestamp}.${ext}`;
        
        const link = document.createElement("a");
        link.download = fileName;
        link.href = URL.createObjectURL(this.state.outputCanvasBlob);
        link.click();
        
        // Clean up
        setTimeout(() => URL.revokeObjectURL(link.href), 100);
    }
};

document.addEventListener("DOMContentLoaded", () => App.init());

