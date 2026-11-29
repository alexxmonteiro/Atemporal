class ItemPickup extends Pickup {
  constructor(x, y, name, effectType, effectValue, lockId = null) {
    const isKey = effectType === ItemEffect.KEY;

    super(
      x,
      y,
      name,
      isKey ? COLORS.keyPickup : COLORS.itemPickup,
      isKey ? "key" : "potion"
    );
    this.effectType = effectType;
    this.effectValue = effectValue;
    this.lockId = lockId;
  }

  toItem() {
    return {
      name: this.name,
      effectType: this.effectType,
      effectValue: this.effectValue,
      lockId: this.lockId,
    };
  }
}