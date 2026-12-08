import Lean

namespace InvoicePosting

/-- One tick is 0.0001 currency units: scale-two hours times a scale-two rate.
    A half-cent tie rounds away from zero, as PostgreSQL numeric does. -/
def cents (ticks : Int) : Int :=
  if ticks < 0 then -((-ticks + 50) / 100) else (ticks + 50) / 100

theorem error_at_most_half_cent (ticks : Int) :
    -50 ≤ ticks - 100 * cents ticks ∧ ticks - 100 * cents ticks ≤ 50 := by
  unfold cents
  split <;> omega

theorem positive_tie (whole : Nat) :
    cents (100 * (whole : Int) + 50) = whole + 1 := by
  unfold cents
  split <;> omega

theorem negative_tie (whole : Nat) :
    cents (-(100 * (whole : Int) + 50)) = -(whole + 1 : Int) := by
  unfold cents
  split <;> omega

structure Trace where
  rawTicks : List Int
  lineCents : List Int
  subtotalCents : Int
deriving Lean.FromJson

def valid (t : Trace) : Bool :=
  t.lineCents == t.rawTicks.map cents && t.subtotalCents == t.lineCents.sum

theorem reconciles {t : Trace} (h : valid t = true) :
    t.subtotalCents = (t.rawTicks.map cents).sum := by
  simp [valid] at h
  rw [h.2, h.1]

-- Rounding the two half-cent lines only after summing produces the wrong header.
example : valid ⟨[50, 50], [1, 1], 1⟩ = false := by decide
example : valid ⟨[50, 50], [0, 2], 2⟩ = false := by decide

end InvoicePosting

def main : IO Unit := do
  let raw ← (← IO.getStdin).getLine
  let value ← IO.ofExcept (Lean.Json.parse raw >>= Lean.fromJson? (α := List InvoicePosting.Trace))
  if value.isEmpty then throw (IO.userError "Missing invoice posting traces")
  for (trace, index) in value.zipIdx do
    unless InvoicePosting.valid trace do
      throw (IO.userError s!"Invoice {index} fails line rounding or subtotal reconciliation")
  IO.println s!"Reconciled {value.length} invoice posting traces"
