export type Minor = number;
export type UserId = string;

export type WeightedParticipant = {
  userId: UserId;
  weight: number;
};

export type Allocation = {
  userId: UserId;
  amountMinor: Minor;
  weight: number;
};
