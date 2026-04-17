from PIL import Image

try:
    img = Image.open("electron/icon.png")
    # Resize to 256x256 using Lanczos filter for best quality upscaling (though still blurry from 32x32)
    # Using older PIL attribute if Resampling enum not available, or just default which is usually bicubic
    # Ideally: img = img.resize((256, 256), Image.Resampling.LANCZOS)
    # Fallback to simple resize
    img = img.resize((256, 256))
    img.save("electron/icon.png")
    print("Icon resized successfully to 256x256")
except Exception as e:
    print(f"Error resizing icon: {e}")
    exit(1)
